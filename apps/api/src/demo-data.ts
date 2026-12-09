import type { OrgRole } from '@health/contracts';
import { AccountModel, MembershipModel, OrganizationModel, PatientModel } from './models.js';
import { hashPassword } from './password.js';

const demoAccounts: { email: string; name: string; north?: OrgRole; south?: OrgRole }[] = [
  { email: 'admin@north.example.test', name: 'Demo Organization Admin', north: 'administrator', south: 'auditor' },
  { email: 'clinician@north.example.test', name: 'Demo North Clinician', north: 'clinician' },
  { email: 'auditor@north.example.test', name: 'Demo North Auditor', north: 'auditor' },
  { email: 'clinician@south.example.test', name: 'Demo South Clinician', south: 'clinician' },
];

export async function seedDemo(password: string) {
  const north = await OrganizationModel.findOneAndUpdate(
    { slug: 'demo-north' }, { $setOnInsert: { name: 'North Demo Clinic' } }, { upsert: true, returnDocument: 'after' },
  );
  const south = await OrganizationModel.findOneAndUpdate(
    { slug: 'demo-south' }, { $setOnInsert: { name: 'South Demo Clinic' } }, { upsert: true, returnDocument: 'after' },
  );

  for (const { email, name, north: northRole, south: southRole } of demoAccounts) {
    let account = await AccountModel.findOne({ email });
    if (!account) account = await AccountModel.create({ email, name, passwordHash: await hashPassword(password) });
    for (const [org, role] of [[north, northRole], [south, southRole]] as const) {
      if (role) await MembershipModel.updateOne(
        { accountId: account._id, orgId: org._id }, { $setOnInsert: { role, active: true } }, { upsert: true },
      );
    }
  }

  for (const [org, reference, displayName] of [
    [north, 'DEMO-N101', 'Demo Patient Juniper'],
    [north, 'DEMO-N102', 'Demo Patient Clover'],
    [south, 'DEMO-S101', 'Demo Patient Alder'],
    [south, 'DEMO-S102', 'Demo Patient Fern'],
  ] as const) {
    await PatientModel.updateOne({ orgId: org._id, reference },
      { $setOnInsert: { displayName, status: 'active' } }, { upsert: true });
  }
}
