export const ORG_ROLE_LABELS = {
  administrator: 'Organization administrator',
  clinician: 'Clinician',
  auditor: 'Auditor',
} as const;

export type OrgRole = keyof typeof ORG_ROLE_LABELS;
export type OrgPermission = 'patients:read' | 'patients:write' | 'audit:read';

export interface User {
  id: string;
  name: string;
  email: string;
  organizations: OrganizationAccess[];
}

export interface OrganizationAccess {
  id: string;
  name: string;
  role: OrgRole;
}

export const PATIENT_STATUS_LABELS = {
  active: 'Active',
  archived: 'Archived',
} as const;

export type PatientStatus = keyof typeof PATIENT_STATUS_LABELS;

export interface Patient {
  id: string;
  displayName: string;
  reference: string;
  status: PatientStatus;
}

export const AUDIT_ACTION_LABELS = {
  'patients.list': 'Viewed patient directory',
  'patients.detail': 'Viewed patient record',
  'patients.status': 'Updated patient status',
  'audit.list': 'Viewed audit log',
} as const;

export const AUDIT_OUTCOME_LABELS = {
  succeeded: 'Succeeded',
  denied: 'Denied',
  not_found: 'Record not found',
} as const;

export type AuditAction = keyof typeof AUDIT_ACTION_LABELS;
export type AuditOutcome = keyof typeof AUDIT_OUTCOME_LABELS;

export interface AuditEvent {
  id: string;
  at: string;
  actorId: string;
  action: AuditAction;
  outcome: AuditOutcome;
  patientId?: string;
}

export const ORGANIZATION_UNAVAILABLE = 'organization_unavailable';

export interface ApiErrorBody {
  error: { code: string; message: string };
}
