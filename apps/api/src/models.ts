import {
  AUDIT_ACTION_LABELS, AUDIT_OUTCOME_LABELS, ORG_ROLE_LABELS, PATIENT_STATUS_LABELS,
  type AuditAction, type AuditOutcome, type OrgRole, type PatientStatus,
} from '@health/contracts';
import mongoose, { Schema, type Types } from 'mongoose';

const accountSchema = new Schema({
  name: { type: String, required: true },
  email: { type: String, required: true, unique: true },
  passwordHash: { type: String, required: true, select: false },
  active: { type: Boolean, required: true, default: true },
  sessionVersion: { type: Number, required: true, default: 0 },
});

const sessionSchema = new Schema({
  tokenHash: { type: String, required: true, unique: true },
  accountId: { type: Schema.Types.ObjectId, ref: 'Account', required: true },
  accountVersion: { type: Number, required: true },
  expiresAt: { type: Date, required: true, expires: 0 },
});

const organizationSchema = new Schema({
  slug: { type: String, required: true, unique: true },
  name: { type: String, required: true },
});

const membershipSchema = new Schema({
  orgId: { type: Schema.Types.ObjectId, ref: 'Organization', required: true },
  accountId: { type: Schema.Types.ObjectId, ref: 'Account', required: true },
  role: { type: String, required: true, enum: Object.keys(ORG_ROLE_LABELS) as OrgRole[] },
  active: { type: Boolean, required: true, default: true },
});
membershipSchema.index({ accountId: 1, orgId: 1 }, { unique: true });

const patientSchema = new Schema({
  orgId: { type: Schema.Types.ObjectId, ref: 'Organization', required: true },
  displayName: { type: String, required: true },
  reference: { type: String, required: true },
  status: { type: String, required: true, enum: Object.keys(PATIENT_STATUS_LABELS) as PatientStatus[] },
});
patientSchema.index({ orgId: 1, reference: 1 }, { unique: true });
patientSchema.index({ orgId: 1, displayName: 1, _id: 1 });

interface AuditRecord {
  orgId: Types.ObjectId;
  actorId: Types.ObjectId;
  at: Date;
  action: AuditAction;
  outcome: AuditOutcome;
  patientId?: Types.ObjectId;
}

const auditSchema = new Schema<AuditRecord>({
  orgId: { type: Schema.Types.ObjectId, ref: 'Organization', required: true, immutable: true },
  actorId: { type: Schema.Types.ObjectId, ref: 'Account', required: true, immutable: true },
  at: { type: Date, required: true, immutable: true },
  action: { type: String, required: true, enum: Object.keys(AUDIT_ACTION_LABELS), immutable: true },
  outcome: { type: String, required: true, enum: Object.keys(AUDIT_OUTCOME_LABELS), immutable: true },
  patientId: { type: Schema.Types.ObjectId, ref: 'Patient', immutable: true },
}, { versionKey: false });
auditSchema.index({ orgId: 1, at: -1, _id: -1 });

export const AccountModel = mongoose.model('Account', accountSchema);
export const SessionModel = mongoose.model('Session', sessionSchema);
export const OrganizationModel = mongoose.model('Organization', organizationSchema);
export const MembershipModel = mongoose.model('Membership', membershipSchema);
export const PatientModel = mongoose.model('Patient', patientSchema);
export const AuditModel = mongoose.model('AuditEvent', auditSchema);

export async function connectDatabase(uri: string, dbName?: string) {
  await mongoose.connect(uri, { dbName });
  const hello = await mongoose.connection.db!.admin().command({ hello: 1 });
  if (!hello.setName && hello.msg !== 'isdbgrid') {
    throw new Error('Use a MongoDB replica set or sharded cluster for audited transactions.');
  }
  await Promise.all([AccountModel, SessionModel, OrganizationModel, MembershipModel, PatientModel, AuditModel]
    .map((model) => model.init()));
}
