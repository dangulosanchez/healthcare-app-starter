import { createHash, randomBytes } from 'node:crypto';
import type { OrganizationAccess, User } from '@health/contracts';
import { Router, type CookieOptions, type Request, type RequestHandler } from 'express';
import { rateLimit } from 'express-rate-limit';
import { ApiError } from './errors.js';
import { AccountModel, MembershipModel, OrganizationModel, SessionModel } from './models.js';
import { verifyPassword } from './password.js';
import { credentialsInput } from './validation.js';

type Account = ReturnType<typeof AccountModel.hydrate>;

declare global {
  namespace Express {
    interface Locals {
      account: Account;
    }
  }
}

const cookieName = 'healthcare_session';
const sessionDuration = 60 * 60 * 1000;

function tokenHash(token: string) {
  return createHash('sha256').update(token).digest('hex');
}

function sessionToken(req: Request) {
  const cookie = req.get('cookie')?.split(';').map((part) => part.trim())
    .find((part) => part.startsWith(cookieName + '='));
  const token = cookie?.slice(cookieName.length + 1);
  return token && /^[A-Za-z0-9_-]{43}$/.test(token) ? token : undefined;
}

async function toUser(account: Account): Promise<User> {
  const memberships = await MembershipModel.find({ accountId: account._id, active: true });
  const organizations = await OrganizationModel.find({ _id: { $in: memberships.map(({ orgId }) => orgId) } })
    .sort({ name: 1, _id: 1 });
  const roles = new Map(memberships.map(({ orgId, role }) => [orgId.toString(), role]));
  const access: OrganizationAccess[] = organizations.flatMap(({ id, name }) => {
    const role = roles.get(id);
    return role ? [{ id, name, role }] : [];
  });
  return { id: account.id, name: account.name, email: account.email, organizations: access };
}

export const requireSession: RequestHandler = async (req, res, next) => {
  const token = sessionToken(req);
  const session = token && await SessionModel.findOne({ tokenHash: tokenHash(token), expiresAt: { $gt: new Date() } });
  const account = session && await AccountModel.findOne({ _id: session.accountId, active: true, sessionVersion: session.accountVersion });
  if (!account) throw new ApiError(401, 'unauthenticated', 'Sign in to continue.');
  res.locals.account = account;
  next();
};

export function requireWebOrigin(origin: string): RequestHandler {
  return (req, _res, next) => {
    if (!['GET', 'HEAD', 'OPTIONS'].includes(req.method) && req.get('origin') !== origin) {
      throw new ApiError(403, 'invalid_origin', 'This request must come from the web workspace.');
    }
    next();
  };
}

export function createAuthRouter(secureCookies: boolean) {
  const router = Router();
  const cookie: CookieOptions = { httpOnly: true, secure: secureCookies, sameSite: 'strict', path: '/api' };

  const signInLimit = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 12,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    skipSuccessfulRequests: true,
    message: { error: { code: 'too_many_attempts', message: 'Too many sign-in attempts. Try again in 15 minutes.' } },
  });

  router.post('/sign-in', signInLimit, async (req, res) => {
    const { email, password } = credentialsInput.parse(req.body);
    const account = await AccountModel.findOne({ email }).select('+passwordHash');
    const authenticated = await verifyPassword(password, account?.passwordHash);
    if (!account?.active || !authenticated) {
      throw new ApiError(401, 'invalid_credentials', 'Email or password is incorrect.');
    }

    const user = await toUser(account);
    const token = randomBytes(32).toString('base64url');
    const oldToken = sessionToken(req);
    if (oldToken) await SessionModel.deleteOne({ tokenHash: tokenHash(oldToken) });
    await SessionModel.create({
      tokenHash: tokenHash(token),
      accountId: account._id,
      accountVersion: account.sessionVersion,
      expiresAt: new Date(Date.now() + sessionDuration),
    });
    res.cookie(cookieName, token, { ...cookie, maxAge: sessionDuration }).json({ user });
  });

  router.get('/session', requireSession, async (_req, res) => {
    res.json({ user: await toUser(res.locals.account) });
  });

  router.post('/sign-out', async (req, res) => {
    const token = sessionToken(req);
    if (token) await SessionModel.deleteOne({ tokenHash: tokenHash(token) });
    res.clearCookie(cookieName, cookie).sendStatus(204);
  });

  return router;
}
