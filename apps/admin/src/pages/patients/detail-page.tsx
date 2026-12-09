import { PATIENT_STATUS_LABELS, type OrganizationAccess, type Patient, type PatientStatus } from "@health/contracts";
import { hasOrgPermission } from "@health/core";
import { patients } from "@health/services";
import { ArrowLeft } from "lucide-react";
import { useState, type FormEvent } from "react";
import { Link, useParams } from "react-router";
import { ApiError, errorMessage } from "../../api";
import { Button, Notice, SelectField } from "../../components/controls";
import { Icon } from "../../components/icon";
import { PageHeading } from "../../components/layout";
import { ResourceState } from "../../components/resource-state";
import { useApiMutation } from "../../use-api-mutation";
import { useResource } from "../../use-resource";

export function PatientDetailPage({ org }: { org: OrganizationAccess }) {
  const { patientId } = useParams();
  const { resource, retry, refresh } = useResource(patientId ? patients.detail(org.id, patientId) : null);
  const patient = resource.status === "ready" ? resource.data.patient : undefined;

  return (
    <>
      <Link className="back-link" to={"/orgs/" + org.id + "/patients"}><Icon glyph={ArrowLeft} size={16} />All patients</Link>
      <PageHeading title={patient?.displayName ?? "Patient record"} description={patient ? "Synthetic patient record" : undefined} />
      {resource.status === "loading" && <ResourceState loading="Loading patient…" retry={retry} />}
      {resource.status === "failed" && <ResourceState error={resource.message} retry={retry} />}
      {patient && <>
        <dl className="panel record-facts">
          <div><dt>Reference</dt><dd>{patient.reference}</dd></div>
          <div><dt>Status</dt><dd>{PATIENT_STATUS_LABELS[patient.status]}</dd></div>
        </dl>
        {hasOrgPermission(org.role, "patients:write") && (
          <PatientStatusForm key={patient.id} orgId={org.id} patient={patient} onSaved={refresh} onAccessError={retry} />
        )}
      </>}
    </>
  );
}

function PatientStatusForm({ orgId, patient, onSaved, onAccessError }: {
  orgId: string; patient: Patient; onSaved: () => void; onAccessError: () => void;
}) {
  const send = useApiMutation();
  const [selected, setSelected] = useState<PatientStatus>(patient.status);
  const [saved, setSaved] = useState<PatientStatus>(patient.status);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [problem, setProblem] = useState("");

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setProblem("");
    setMessage("");
    try {
      const result = await send(patients.setStatus(orgId, patient.id, selected));
      setSaved(result.patient.status);
      setMessage("Patient status saved.");
      onSaved();
    } catch (error) {
      setProblem(errorMessage(error));
      if (error instanceof ApiError && (error.status === 403 || error.status === 404)) onAccessError();
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="panel stack" onSubmit={save} aria-busy={busy} aria-label="Update patient status">
      <Notice kind="error">{problem}</Notice>
      <Notice>{message}</Notice>
      <SelectField label="Record status" value={selected} disabled={busy}
        onChange={(event) => setSelected(event.currentTarget.value as PatientStatus)}>
        {Object.entries(PATIENT_STATUS_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
      </SelectField>
      <Button type="submit" disabled={busy || selected === saved}>{busy ? "Saving…" : "Save status"}</Button>
    </form>
  );
}
