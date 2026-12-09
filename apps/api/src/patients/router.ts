import { PATIENT_STATUS_LABELS, type Patient, type PatientStatus } from '@health/contracts';
import { Router } from 'express';
import mongoose from 'mongoose';
import { z } from 'zod';
import { appendAudit } from '../audit/events.js';
import { ApiError } from '../errors.js';
import { PatientModel } from '../models.js';
import { requireOrgPermission } from '../organizations/access.js';
import { objectId } from '../validation.js';

const statusInput = z.strictObject({ status: z.enum(Object.keys(PATIENT_STATUS_LABELS) as PatientStatus[]) });
type StoredPatient = ReturnType<typeof PatientModel.hydrate>;

function toPatient(patient: StoredPatient): Patient {
  return { id: patient.id, displayName: patient.displayName, reference: patient.reference, status: patient.status };
}

function notFound() {
  return new ApiError(404, 'not_found', 'Patient record not found.');
}

export function createPatientRouter() {
  const router = Router();

  router.get('/', requireOrgPermission('patients:read', 'patients.list'), async (_req, res) => {
    const { orgId, actorId } = res.locals.orgAccess;
    const records = await PatientModel.find({ orgId }).sort({ displayName: 1, _id: 1 }).limit(100);
    await appendAudit({ orgId, actorId, action: 'patients.list', outcome: 'succeeded' });
    res.json({ patients: records.map(toPatient) });
  });

  router.get('/:patientId', requireOrgPermission('patients:read', 'patients.detail'), async (req, res) => {
    const { orgId, actorId } = res.locals.orgAccess;
    const record = await PatientModel.findOne({ orgId, _id: objectId.parse(req.params.patientId) });
    if (!record) {
      await appendAudit({ orgId, actorId, action: 'patients.detail', outcome: 'not_found' });
      throw notFound();
    }
    await appendAudit({ orgId, actorId, action: 'patients.detail', outcome: 'succeeded', patientId: record._id });
    res.json({ patient: toPatient(record) });
  });

  router.patch('/:patientId', requireOrgPermission('patients:write', 'patients.status'), async (req, res) => {
    const { orgId, actorId } = res.locals.orgAccess;
    const id = objectId.parse(req.params.patientId);
    const { status } = statusInput.parse(req.body);
    const record = await mongoose.connection.transaction(async (session) => {
      const updated = await PatientModel.findOneAndUpdate(
        { orgId, _id: id }, { status }, { returnDocument: 'after', runValidators: true, session },
      );
      await appendAudit({
        orgId, actorId, action: 'patients.status',
        outcome: updated ? 'succeeded' : 'not_found',
        patientId: updated?._id,
      }, session);
      return updated;
    });
    if (!record) throw notFound();
    res.json({ patient: toPatient(record) });
  });

  return router;
}
