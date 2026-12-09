import { AUDIT_ACTION_LABELS, AUDIT_OUTCOME_LABELS } from "@health/contracts";
import { audit } from "@health/services";
import { RefreshCw } from "lucide-react";
import { Button } from "../../components/controls";
import { PageHeading } from "../../components/layout";
import { ResourceState } from "../../components/resource-state";
import { useResource } from "../../use-resource";

const timestamp = new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" });

export function AuditPage({ orgId, userId }: { orgId: string; userId: string }) {
  const { resource, retry, refresh } = useResource(audit.list(orgId));
  return (
    <>
      <PageHeading title="Audit log" description="The latest 100 events for this organization."
        actions={<Button variant="secondary" icon={RefreshCw} disabled={resource.status === "loading"} onClick={refresh}>Refresh</Button>} />
      {resource.status === "loading" && <ResourceState loading="Loading audit events…" retry={retry} />}
      {resource.status === "failed" && <ResourceState error={resource.message} retry={retry} />}
      {resource.status === "ready" && (resource.data.events.length ? (
        <div className="panel table-scroll" role="region" aria-label="Organization audit events" tabIndex={0}>
          <table className="data-table">
            <caption className="visually-hidden">Recent organization audit events</caption>
            <thead><tr><th scope="col">Time</th><th scope="col">Action</th><th scope="col">Outcome</th><th scope="col">Actor</th><th scope="col">Record ID</th></tr></thead>
            <tbody>
              {resource.data.events.map((event) => (
                <tr key={event.id}>
                  <td><time dateTime={event.at}>{timestamp.format(new Date(event.at))}</time></td>
                  <th scope="row">{AUDIT_ACTION_LABELS[event.action]}</th>
                  <td>{AUDIT_OUTCOME_LABELS[event.outcome]}</td>
                  <td>{event.actorId === userId ? "You" : <code>{event.actorId}</code>}</td>
                  <td>{event.patientId ? <code>{event.patientId}</code> : "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : <p className="panel">There are no recorded events yet.</p>)}
    </>
  );
}
