import type { User } from "@health/contracts";
import { useState } from "react";
import { Link, Navigate, Route, Routes, useLocation } from "react-router";
import { errorMessage } from "./api";
import { Notice } from "./components/controls";
import { AccountControl, Brand, Main, PageHeading, SkipLink } from "./components/layout";
import { ResourceState } from "./components/resource-state";
import { OrganizationWorkspace } from "./pages/organizations/workspace";
import { SignInPage } from "./pages/sign-in";
import { useSession } from "./session";

export function App() {
  const { session, refresh } = useSession();
  const location = useLocation();

  if (session.status === "loading" || session.status === "unavailable") {
    return (
      <>
        <SkipLink />
        <Main className="connection-page">
          <PageHeading title="Healthcare Starter" />
          {session.status === "loading"
            ? <ResourceState loading="Checking your session…" retry={() => void refresh()} />
            : <ResourceState error={session.message} retry={() => void refresh()} />}
        </Main>
      </>
    );
  }

  return (
    <>
      <SkipLink />
      <Routes>
        <Route path="/sign-in" element={<SignInPage />} />
        <Route path="*" element={session.status === "active"
          ? <Workspace user={session.user} />
          : <Navigate replace to="/sign-in" state={{ from: location.pathname + location.search }} />} />
      </Routes>
    </>
  );
}

function Workspace({ user }: { user: User }) {
  const { signOut } = useSession();
  const [signingOut, setSigningOut] = useState(false);
  const [problem, setProblem] = useState("");
  const firstOrganization = user.organizations[0];

  async function handleSignOut() {
    setSigningOut(true);
    setProblem("");
    try {
      await signOut();
    } catch (error) {
      setProblem(errorMessage(error));
      setSigningOut(false);
    }
  }

  return (
    <div className="workspace">
      <header className="workspace-header">
        <div className="workspace-bar">
          <Link className="workspace-brand" to="/"><Brand /></Link>
          <AccountControl user={user} signingOut={signingOut} onSignOut={() => void handleSignOut()} />
        </div>
      </header>
      <Main className="workspace-main">
        <div className="workspace-content">
          <Notice kind="error">{problem}</Notice>
          <Routes>
            <Route index element={firstOrganization ? <Navigate to={"/orgs/" + firstOrganization.id} replace /> : (
              <PageHeading title="No organizations assigned" description="Ask your administrator to confirm your membership." />
            )} />
            <Route path="orgs/:orgId/*" element={<OrganizationWorkspace user={user} />} />
            <Route path="*" element={<>
              <PageHeading title="Page not found" />
              <Link to="/">Back to workspace</Link>
            </>} />
          </Routes>
        </div>
      </Main>
    </div>
  );
}
