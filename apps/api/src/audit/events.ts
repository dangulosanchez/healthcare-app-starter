import type { AuditAction, AuditEvent, AuditOutcome } from '@health/contracts';
import type { ClientSession, Types } from 'mongoose';
import { AuditModel } from '../models.js';

type Actor = { orgId: Types.ObjectId; actorId: Types.ObjectId };
type Event = Actor & { action: AuditAction; outcome: AuditOutcome; patientId?: Types.ObjectId };

export async function appendAudit(event: Event, session?: ClientSession) {
  const record = new AuditModel({ ...event, at: new Date() });
  await record.save({ session });
}

export async function recentAudit(orgId: Types.ObjectId): Promise<AuditEvent[]> {
  const events = await AuditModel.find({ orgId }).sort({ at: -1, _id: -1 }).limit(100);
  return events.map((event) => ({
    id: event.id,
    at: event.at.toISOString(),
    actorId: event.actorId.toString(),
    action: event.action,
    outcome: event.outcome,
    patientId: event.patientId?.toString(),
  }));
}
