# Healthcare App Starter

A private MERN starter for building healthcare workflows with synthetic data. It adapts the maintenance app’s React shell, form components, server-side access pattern, and typed API calls. It contains two demo organizations and four fictional patient records. The sample supports viewing records and updating their status.

This starter has not undergone a HIPAA compliance review. Use synthetic data only. Deployments that handle protected health information require a separate review of software, infrastructure, vendors, and operating procedures.

## Run the demo

Use Node 22.18+, 24.3+, or 26+, npm, and a MongoDB replica set. The replica set lets MongoDB commit each patient change and its audit event in one transaction. The API and browser use ports 4300 and 5280 so that they can run alongside the maintenance app.

If you already have a local replica set, use its URI. With Docker, the following starts a local development replica set. Run the second command after MongoDB starts.

```sh
docker run -d --name healthcare-starter-mongo -p 127.0.0.1:27047:27047 mongo:8.0 \
  mongod --replSet healthstarter --bind_ip_all --port 27047
docker exec healthcare-starter-mongo mongosh --port 27047 --eval \
  'rs.initiate({_id:"healthstarter",members:[{_id:0,host:"127.0.0.1:27047"}]})'
```

```sh
npm ci
cp apps/api/.env.example apps/api/.env
```

Set `DEMO_PASSWORD` in the ignored `apps/api/.env` to a development-only password of 12–128 characters, then run `npm run seed:demo`. The seed accepts a loopback replica-set URI for the `healthcare_starter_demo` database and refuses production mode. It adds missing fixtures without resetting existing passwords or record status. Remove the seed password from the file after use.

Run `npm run dev:api` and `npm run dev:admin` in separate terminals. Open [the starter](http://127.0.0.1:5280) and sign in with one of these fictional accounts and your demo password.

| Demo account | North Demo Clinic | South Demo Clinic |
| --- | --- | --- |
| `admin@north.example.test` | Organization administrator | Auditor |
| `clinician@north.example.test` | Clinician | |
| `auditor@north.example.test` | Auditor | |
| `clinician@south.example.test` | | Clinician |

Administrators can view and update patients and review audit activity in their organization. Clinicians can view and update patients. Auditors can review audit activity. Demo memberships are provisioned by the seed. This starter has no invitation, enrollment, or production account provisioning flow.

## Access and audit design

- The API checks the current account and membership on every organization request. Each patient or audit query includes the organization from that checked membership. The client uses the same role permissions to display available actions.
- A rejected resource refresh clears the displayed response. If the API reports that an organization is unavailable, the browser closes that workspace and refreshes the account’s organization list.
- The browser uses an HTTP-only, same-site cookie. The API stores session token hashes, checks the browser origin on writes, and requires HTTPS for the configured production web origin. The demo uses local password sign-in.
- The audit trail records the actor, timestamp, action, outcome, and opaque record ID when applicable. It captures patient directory and record reads, status changes, audit log reads, and in-organization policy denials. Ordinary API errors carry no patient payload. The audit API shows the latest 100 events for the selected organization.
- When an audit entry cannot be saved, patient reads return an error and patient changes roll back. The API has no audit editing endpoints. Database-level tamper resistance, long-term retention, and monitoring require deployment controls.
- Vite proxies browser requests under `/api` to Express during development. A staging deployment should use one HTTPS web origin and proxy `/api` to Express.

## Verify the starter

```sh
npm run typecheck
npm run build
TEST_MONGODB_URI='mongodb://127.0.0.1:27047/?replicaSet=healthstarter' npm test
```

The integration test creates and drops its own uniquely named database. Use a disposable replica set. The test checks organization isolation, role differences, immediate membership revocation, audit entries, and transaction rollback when the audit write fails. Without `TEST_MONGODB_URI`, the integration test is skipped. The GitHub Actions workflow starts a disposable replica set and supplies the URI on pull requests and pushes to `main`.

## Before using real patient data

Have the customer’s privacy and security leads review a documented risk analysis, data flows, vendor agreements and service coverage, and your production identity and MFA design. Establish encrypted and tested backups, audit retention and review, incident response, and patient access and amendment processes. Native mobile and offline patient storage are outside this starter.

[HHS Security Rule guidance](https://www.hhs.gov/hipaa/for-professionals/security/laws-regulations/index.html) · [HHS cloud and business associate guidance](https://www.hhs.gov/hipaa/for-professionals/special-topics/health-information-technology/cloud-computing/index.html)
