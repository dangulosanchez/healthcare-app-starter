import express, { Router } from 'express';
import helmet from 'helmet';
import { createAuditRouter } from './audit/router.js';
import { createAuthRouter, requireSession, requireWebOrigin } from './auth.js';
import { ApiError, handleError } from './errors.js';
import { requireOrganization } from './organizations/access.js';
import { createPatientRouter } from './patients/router.js';

interface AppOptions {
  webOrigin: string;
  secureCookies: boolean;
  trustProxyHops: number;
}

export function createApp({ webOrigin, secureCookies, trustProxyHops }: AppOptions) {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', trustProxyHops);
  app.use(helmet({ strictTransportSecurity: secureCookies ? undefined : false }));

  const api = Router();
  api.use((_req, res, next) => {
    res.set('Cache-Control', 'no-store');
    next();
  });
  api.use(requireWebOrigin(webOrigin), express.json({ limit: '16kb' }));
  api.get('/health', (_req, res) => { res.json({ status: 'ok' }); });
  api.use('/auth', createAuthRouter(secureCookies));

  const organization = Router();
  organization.use('/patients', createPatientRouter());
  organization.use('/audit', createAuditRouter());
  api.use('/orgs/:orgId', requireSession, requireOrganization, organization);

  app.use('/api', api);
  app.use((_req, _res) => { throw new ApiError(404, 'not_found', 'Endpoint not found.'); });
  app.use(handleError);
  return app;
}
