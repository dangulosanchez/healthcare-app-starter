import { ORG_ROLE_LABELS, type OrganizationAccess, type OrgPermission, type User } from "@health/contracts";
import { hasOrgPermission } from "@health/core";
import { ClipboardList, LayoutDashboard, UsersRound } from "lucide-react";
import type { ReactNode } from "react";
import { Link, NavLink, Route, Routes, useNavigate, useParams } from "react-router";
import { SelectField } from "../../components/controls";
import { Icon } from "../../components/icon";
import { PageHeading } from "../../components/layout";
import { AuditPage } from "../audit/list-page";
import { PatientDetailPage } from "../patients/detail-page";
import { PatientListPage } from "../patients/list-page";

const tools = [
  { path: "patients", label: "Patients", icon: UsersRound, permission: "patients:read", description: "Open a synthetic patient record." },
  { path: "audit", label: "Audit log", icon: ClipboardList, permission: "audit:read", description: "Review recent activity in this organization." },
] as const;

export function OrganizationWorkspace({ user }: { user: User }) {
  const { orgId } = useParams();
  const org = user.organizations.find(({ id }) => id === orgId);
  if (!org) return <Unavailable title="Organization unavailable" />;
  return <OrganizationRoutes key={org.id} org={org} user={user} />;
}

function OrganizationRoutes({ org, user }: { org: OrganizationAccess; user: User }) {
  const navigate = useNavigate();
  const home = "/orgs/" + org.id;
  const available = tools.filter(({ permission }) => hasOrgPermission(org.role, permission));

  function requireAccess(permission: OrgPermission, page: ReactNode) {
    if (hasOrgPermission(org.role, permission)) return page;
    return <Unavailable title="Access restricted" home={home} />;
  }

  return (
    <>
      <div className="organization-bar">
        <SelectField label="Organization" value={org.id} onChange={(event) => navigate("/orgs/" + event.currentTarget.value)}>
          {user.organizations.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
        </SelectField>
        <nav className="workspace-nav" aria-label="Organization workspace">
          <ul>
            <li><NavLink to={home} end><Icon glyph={LayoutDashboard} size={16} />Overview</NavLink></li>
            {available.map(({ path, label, icon }) => (
              <li key={path}><NavLink to={home + "/" + path}><Icon glyph={icon} size={16} />{label}</NavLink></li>
            ))}
          </ul>
        </nav>
        <p className="organization-role">{ORG_ROLE_LABELS[org.role]}</p>
      </div>
      <Routes>
        <Route index element={<>
          <PageHeading title={org.name} description="Use this workspace to try organization roles and patient activity with synthetic data." />
          <ul className="overview-list" aria-label="Available tools">
            {available.map(({ path, label, icon, description }) => (
              <li key={path} className="panel overview-card">
                <h2><Link to={home + "/" + path}><span className="overview-icon"><Icon glyph={icon} size={19} /></span>{label}</Link></h2>
                <p>{description}</p>
              </li>
            ))}
          </ul>
        </>} />
        <Route path="patients" element={requireAccess("patients:read", <PatientListPage orgId={org.id} />)} />
        <Route path="patients/:patientId" element={requireAccess("patients:read", <PatientDetailPage org={org} />)} />
        <Route path="audit" element={requireAccess("audit:read", <AuditPage orgId={org.id} userId={user.id} />)} />
        <Route path="*" element={<Unavailable title="Page not found" home={home} />} />
      </Routes>
    </>
  );
}

function Unavailable({ title, home = "/" }: { title: string; home?: string }) {
  return (
    <>
      <PageHeading title={title} />
      <Link to={home}>Back to workspace</Link>
    </>
  );
}
