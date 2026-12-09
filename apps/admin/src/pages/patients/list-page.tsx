import { PATIENT_STATUS_LABELS } from "@health/contracts";
import { patients } from "@health/services";
import { Link } from "react-router";
import { PageHeading } from "../../components/layout";
import { ResourceState } from "../../components/resource-state";
import { useResource } from "../../use-resource";

export function PatientListPage({ orgId }: { orgId: string }) {
  const { resource, retry } = useResource(patients.list(orgId));

  return (
    <>
      <PageHeading title="Patients" description="Synthetic records for the selected organization." />
      {resource.status === "loading" && <ResourceState loading="Loading patients…" retry={retry} />}
      {resource.status === "failed" && <ResourceState error={resource.message} retry={retry} />}
      {resource.status === "ready" && (resource.data.patients.length ? (
        <div className="panel table-scroll" role="region" aria-label="Patient directory" tabIndex={0}>
          <table className="data-table">
            <caption className="visually-hidden">Synthetic patients</caption>
            <thead><tr><th scope="col">Name</th><th scope="col">Reference</th><th scope="col">Status</th></tr></thead>
            <tbody>
              {resource.data.patients.map((patient) => (
                <tr key={patient.id}>
                  <th scope="row"><Link to={"/orgs/" + orgId + "/patients/" + patient.id}>{patient.displayName}</Link></th>
                  <td>{patient.reference}</td><td>{PATIENT_STATUS_LABELS[patient.status]}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : <p className="panel">There are no synthetic patient records in this organization.</p>)}
    </>
  );
}
