import type { OrgPermission, OrgRole } from '@health/contracts';

const rolePermissions: Readonly<Record<OrgRole, readonly OrgPermission[]>> = {
  administrator: ['patients:read', 'patients:write', 'audit:read'],
  clinician: ['patients:read', 'patients:write'],
  auditor: ['audit:read'],
};

export function hasOrgPermission(role: OrgRole | undefined, permission: OrgPermission): boolean {
  return role !== undefined && Object.hasOwn(rolePermissions, role) && rolePermissions[role].includes(permission);
}
