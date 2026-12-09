import { Router } from 'express';
import { requireOrgPermission } from '../organizations/access.js';
import { appendAudit, recentAudit } from './events.js';

export function createAuditRouter() {
  const router = Router();
  router.get('/', requireOrgPermission('audit:read', 'audit.list'), async (_req, res) => {
    const { orgId, actorId } = res.locals.orgAccess;
    const events = await recentAudit(orgId);
    await appendAudit({ orgId, actorId, action: 'audit.list', outcome: 'succeeded' });
    res.json({ events });
  });
  return router;
}
