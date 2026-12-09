import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { once } from 'node:events';
import type { Server } from 'node:http';
import { test } from 'node:test';
import { ORGANIZATION_UNAVAILABLE, type ApiErrorBody, type AuditEvent, type Patient, type User } from '@health/contracts';
import mongoose from 'mongoose';
import { createApp } from '../src/app.js';
import { seedDemo } from '../src/demo-data.js';
import { AuditModel, connectDatabase, MembershipModel, PatientModel } from '../src/models.js';

const mongoUri = process.env.TEST_MONGODB_URI;
const origin = 'http://127.0.0.1:5280';
const password = randomUUID();

test('organization scope, patient access, and the audit trail hold through the API', {
  skip: !mongoUri && 'Set TEST_MONGODB_URI to a test replica set.',
  timeout: 30_000,
}, async (t) => {
  assert.ok(mongoUri);
  const dbName = 'health_starter_test_' + randomUUID().replaceAll('-', '');
  let server: Server | undefined;
  t.after(async () => {
    try {
      if (server?.listening) await new Promise<void>((resolve, reject) => {
        server!.close((error) => error ? reject(error) : resolve());
        server!.closeAllConnections();
      });
      if (mongoose.connection.readyState === 1 && mongoose.connection.name === dbName) {
        await mongoose.connection.dropDatabase();
      }
    } finally {
      await mongoose.disconnect();
    }
  });
  await connectDatabase(mongoUri, dbName);
  await seedDemo(password);

  server = createApp({ webOrigin: origin, secureCookies: true, trustProxyHops: 0 }).listen(0, '127.0.0.1');
  await once(server, 'listening');
  const address = server.address();
  assert.ok(address && typeof address !== 'string');
  const api = 'http://127.0.0.1:' + address.port + '/api';

  function request(path: string, options: { cookie?: string; method?: string; body?: object; origin?: string } = {}) {
    const headers = new Headers({ Origin: options.origin ?? origin });
    if (options.cookie) headers.set('Cookie', options.cookie);
    if (options.body) headers.set('Content-Type', 'application/json');
    return fetch(api + path, { headers, method: options.method, body: JSON.stringify(options.body) });
  }

  async function json<T>(response: Response): Promise<T> {
    assert.equal(response.status, 200);
    assert.equal(response.headers.get('Cache-Control'), 'no-store');
    return await response.json() as T;
  }

  async function signIn(email: string) {
    const response = await request('/auth/sign-in', { method: 'POST', body: { email, password } });
    const cookie = response.headers.get('Set-Cookie');
    assert.match(cookie ?? '', /(?=.*HttpOnly)(?=.*Secure)(?=.*SameSite=Strict)/i);
    const { user } = await json<{ user: User }>(response);
    assert.equal(Object.hasOwn(user, 'passwordHash'), false);
    return { user, cookie: cookie!.split(';')[0] };
  }

  const admin = await signIn('admin@north.example.test');
  const clinician = await signIn('clinician@north.example.test');
  const auditor = await signIn('auditor@north.example.test');
  const southClinician = await signIn('clinician@south.example.test');
  const [north, south] = admin.user.organizations;
  assert.equal(north.role, 'administrator');
  assert.equal(south.role, 'auditor');
  assert.deepEqual(clinician.user.organizations.map(({ id }) => id), [north.id]);

  const northPath = '/orgs/' + north.id;
  const southPath = '/orgs/' + south.id;
  const northPatients = northPath + '/patients';
  const southPatients = southPath + '/patients';
  const northAudit = northPath + '/audit';
  const southAudit = southPath + '/audit';

  assert.equal((await request(northPatients)).status, 401);
  const { patients: northRecords } = await json<{ patients: Patient[] }>(await request(northPatients, clinician));
  const { patients: southRecords } = await json<{ patients: Patient[] }>(await request(southPatients, southClinician));
  assert.deepEqual(northRecords.map(({ reference }) => reference).sort(), ['DEMO-N101', 'DEMO-N102']);
  assert.deepEqual(southRecords.map(({ reference }) => reference).sort(), ['DEMO-S101', 'DEMO-S102']);

  const northId = northRecords[0].id;
  const southId = southRecords[0].id;
  const record = northPatients + '/' + northId;
  const foreignAtNorth = northPatients + '/' + southId;
  const setStatus = (path: string, { cookie }: { cookie: string }, status = 'archived', requestOrigin = origin) =>
    request(path, { cookie, method: 'PATCH', body: { status }, origin: requestOrigin });

  const inaccessibleOrg = await request(southPatients, clinician);
  assert.equal(inaccessibleOrg.status, 404);
  const orgError = await inaccessibleOrg.json() as ApiErrorBody;
  assert.equal(orgError.error.code, ORGANIZATION_UNAVAILABLE);
  const missingOrg = await request('/orgs/' + new mongoose.Types.ObjectId() + '/patients', clinician);
  assert.equal(missingOrg.status, 404);
  assert.deepEqual(await missingOrg.json(), orgError);
  assert.equal((await request(southAudit, clinician)).status, 404);
  assert.equal((await request(southPatients, admin)).status, 403);
  assert.equal((await request(northPatients, auditor)).status, 403);
  assert.equal((await request(northAudit, clinician)).status, 403);
  assert.equal((await request(record, auditor)).status, 403);
  assert.equal((await setStatus(record, auditor)).status, 403);
  assert.equal((await setStatus(record, clinician, 'archived', 'https://another.example.test')).status, 403);

  const missingPatient = await request(foreignAtNorth, clinician);
  assert.equal(missingPatient.status, 404);
  assert.equal((await missingPatient.json() as ApiErrorBody).error.code, 'not_found');
  assert.equal((await setStatus(foreignAtNorth, clinician)).status, 404);
  const unexpectedValue = await request(record, {
    cookie: clinician.cookie, method: 'PATCH', body: { status: 'archived', orgId: south.id },
  });
  assert.equal(unexpectedValue.status, 400);
  assert.equal((await PatientModel.findById(southId))?.status, 'active');

  const detail = await json<{ patient: Patient }>(await request(record, clinician));
  assert.equal(detail.patient.id, northId);
  const updated = await json<{ patient: Patient }>(await setStatus(record, clinician));
  assert.equal(updated.patient.status, 'archived');

  const { events } = await json<{ events: AuditEvent[] }>(await request(northAudit, auditor));
  assert.ok(events.some((event) => event.action === 'patients.detail' && event.outcome === 'succeeded'
    && event.actorId === clinician.user.id && event.patientId === northId));
  assert.ok(events.some((event) => event.action === 'patients.status' && event.outcome === 'succeeded'
    && event.actorId === clinician.user.id && event.patientId === northId));
  assert.ok(events.some((event) => event.action === 'patients.status' && event.outcome === 'denied'
    && event.actorId === auditor.user.id));
  assert.ok(events.some((event) => event.action === 'patients.detail' && event.outcome === 'not_found'));
  assert.ok(events.every((event) => event.patientId !== southId && event.actorId !== southClinician.user.id));
  assert.ok(!JSON.stringify(events).includes(northRecords[0].displayName));
  const southEvents = await json<{ events: AuditEvent[] }>(await request(southAudit, admin));
  assert.ok(southEvents.events.every((event) => event.actorId !== clinician.user.id && event.patientId !== northId));

  await MembershipModel.updateOne({ accountId: clinician.user.id, orgId: north.id }, { active: false });
  const revokedMembership = await request(record, clinician);
  assert.equal(revokedMembership.status, 404);
  assert.deepEqual(await revokedMembership.json(), orgError);
  const session = await json<{ user: User }>(await request('/auth/session', clinician));
  assert.deepEqual(session.user.organizations, []);
  assert.equal((await request('/auth/sign-out', { ...clinician, method: 'POST' })).status, 204);
  assert.equal((await request('/auth/session', clinician)).status, 401);

  const database = mongoose.connection.db!;
  await database.command({
    collMod: AuditModel.collection.collectionName,
    validator: { action: { $nin: ['patients.detail', 'patients.status'] } },
  });
  try {
    const prevented = await request(record, admin);
    assert.equal(prevented.status, 500);
    assert.ok(!(await prevented.text()).includes(northRecords[0].displayName));
    assert.equal((await setStatus(record, admin, 'active')).status, 500);
    assert.equal((await PatientModel.findById(northId))?.status, 'archived');
  } finally {
    await database.command({ collMod: AuditModel.collection.collectionName, validator: {} });
  }
});
