import { ORGANIZATION_UNAVAILABLE, type AuditAction, type OrgPermission, type OrgRole } from '@health/contracts';
import { hasOrgPermission } from '@health/core';
import type { RequestHandler } from 'express';
import type { Types } from 'mongoose';
import { appendAudit } from '../audit/events.js';
import { ApiError } from '../errors.js';
import { MembershipModel, OrganizationModel } from '../models.js';
import { objectId } from '../validation.js';

declare global {
  namespace Express {
    interface Locals {
      orgAccess: { orgId: Types.ObjectId; actorId: Types.ObjectId; role: OrgRole };
    }
  }
}

export const requireOrganization: RequestHandler = async (req, res, next) => {
  const requestedOrg = objectId.parse(req.params.orgId);
  const actorId = res.locals.account._id;
  const membership = await MembershipModel.findOne({ accountId: actorId, orgId: requestedOrg, active: true });
  if (!membership || !await OrganizationModel.exists({ _id: membership.orgId })) {
    throw new ApiError(404, ORGANIZATION_UNAVAILABLE, 'Organization not found.');
  }

  res.locals.orgAccess = { orgId: membership.orgId, actorId, role: membership.role };
  next();
};

export function requireOrgPermission(permission: OrgPermission, action: AuditAction): RequestHandler {
  return async (_req, res, next) => {
    const { role, orgId, actorId } = res.locals.orgAccess;
    if (!hasOrgPermission(role, permission)) {
      await appendAudit({ orgId, actorId, action, outcome: 'denied' });
      throw new ApiError(403, 'forbidden', 'Your organization role does not allow this action.');
    }
    next();
  };
}
