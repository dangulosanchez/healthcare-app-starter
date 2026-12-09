import type { AuditEvent, Patient, PatientStatus } from '@health/contracts';
import { mutation, query } from './endpoint.js';

export type { ApiMutation, ApiQuery } from './endpoint.js';

function organizationPath(orgId: string) {
  return '/orgs/' + encodeURIComponent(orgId);
}

function patientPath(orgId: string, patientId: string) {
  return organizationPath(orgId) + '/patients/' + encodeURIComponent(patientId);
}

export const patients = {
  list: (orgId: string) => query<{ patients: Patient[] }>(organizationPath(orgId) + '/patients'),
  detail: (orgId: string, patientId: string) => query<{ patient: Patient }>(patientPath(orgId, patientId)),
  setStatus: (orgId: string, patientId: string, status: PatientStatus) =>
    mutation<{ patient: Patient }>(patientPath(orgId, patientId), 'PATCH', { status }),
};

export const audit = {
  list: (orgId: string) => query<{ events: AuditEvent[] }>(organizationPath(orgId) + '/audit'),
};
