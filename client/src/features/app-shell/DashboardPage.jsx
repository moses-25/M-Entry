import { Badge, Button, Card, Spinner } from '../../components/index.js'
import { BackendIntegrationCard } from '../integration/BackendIntegrationCard.jsx'
import { ORGANIZATION_STATUS } from '../organizations/organizationContext.js'
import { WORKSPACE_KINDS } from './workspaceContext.js'
import { useWorkspace } from './useWorkspace.js'

function AccountSummary({ user }) {
  return (
    <Card raised>
      <h2 className="mb-4 text-xl">Signed-in account</h2>
      <dl className="grid gap-4 sm:grid-cols-2">
        <div>
          <dt className="text-xs font-semibold uppercase tracking-wide text-(--color-text-muted)">
            Name
          </dt>
          <dd className="mt-1 text-(--color-text-primary)">
            {user.firstName} {user.lastName}
          </dd>
        </div>
        <div>
          <dt className="text-xs font-semibold uppercase tracking-wide text-(--color-text-muted)">
            Email
          </dt>
          <dd className="mt-1 break-all text-(--color-text-primary)">
            {user.email}
          </dd>
        </div>
        <div>
          <dt className="text-xs font-semibold uppercase tracking-wide text-(--color-text-muted)">
            Account status
          </dt>
          <dd className="mt-1 text-(--color-text-primary)">
            {user.accountStatus}
          </dd>
        </div>
        <div>
          <dt className="text-xs font-semibold uppercase tracking-wide text-(--color-text-muted)">
            System roles
          </dt>
          <dd className="mt-1 flex flex-wrap gap-2">
            {user.roles.map((role) => (
              <Badge key={role}>{role}</Badge>
            ))}
          </dd>
        </div>
      </dl>
      <p className="mt-4 border-t border-(--color-border-subtle) pt-4 text-sm text-(--color-text-muted)">
        Development mode uses in-memory mock data. Reloading clears the session,
        and no credentials or tokens are stored in the browser.
      </p>
    </Card>
  )
}

function RoleContextCard({ workspace }) {
  return (
    <Card>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-xl">Role context</h2>
        <Badge
          variant={workspace.kind === WORKSPACE_KINDS.OWNER ? 'lime' : 'cobalt'}
        >
          {workspace.roleCode}
        </Badge>
      </div>
      {workspace.responsibilities.length > 0 && (
        <ul className="flex list-disc flex-col gap-2 pl-5 text-sm text-(--color-text-primary)">
          {workspace.responsibilities.map((responsibility) => (
            <li key={responsibility}>{responsibility}</li>
          ))}
        </ul>
      )}
    </Card>
  )
}

function OrganizationContextCard({
  activeOrganization,
  organizationStatus,
  organizationError,
  onRetryOrganization,
  isManager,
}) {
  if (organizationStatus === ORGANIZATION_STATUS.LOADING) {
    return (
      <Card>
        <div className="flex items-center gap-3 text-(--color-text-muted)">
          <Spinner label="Loading active organization" />
          <p role="status">Loading active organization…</p>
        </div>
      </Card>
    )
  }

  if (organizationStatus === ORGANIZATION_STATUS.ERROR) {
    return (
      <Card role="alert">
        <h2 className="mb-2 text-xl">Unable to load organization</h2>
        <p className="mb-4 text-(--color-text-muted)">
          {organizationError ??
            'Organizations could not be loaded. Check your connection and try again.'}
        </p>
        <Button type="button" variant="secondary" onClick={onRetryOrganization}>
          Try again
        </Button>
      </Card>
    )
  }

  if (!activeOrganization) {
    return (
      <Card>
        <h2 className="mb-2 text-xl">No active organization selected</h2>
        <p className="text-(--color-text-muted)">
          An active organization membership is required before organization-scoped
          event management can be used.
        </p>
      </Card>
    )
  }

  return (
    <Card>
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="mb-1 text-xs font-semibold uppercase tracking-[0.18em] text-(--color-brand-lime)">
            Active organization
          </p>
          <h2 className="text-2xl">{activeOrganization.organizationName}</h2>
        </div>
        <Badge variant={isManager ? 'cobalt' : 'lime'}>
          {activeOrganization.organizationRole}
        </Badge>
      </div>
      <p className="mb-4 max-w-2xl text-(--color-text-muted)">
        {activeOrganization.description}
      </p>
      <dl className="grid gap-4 border-t border-(--color-border-subtle) pt-4 sm:grid-cols-2">
        <div>
          <dt className="text-xs font-semibold uppercase tracking-wide text-(--color-text-muted)">
            Contact email
          </dt>
          <dd className="mt-1 break-all text-(--color-text-primary)">
            {activeOrganization.contactEmail ?? 'Not provided'}
          </dd>
        </div>
        <div>
          <dt className="text-xs font-semibold uppercase tracking-wide text-(--color-text-muted)">
            Contact phone
          </dt>
          <dd className="mt-1 text-(--color-text-primary)">
            {activeOrganization.contactPhone ?? 'Not provided'}
          </dd>
        </div>
      </dl>
    </Card>
  )
}

function OrganizerDashboard({
  workspace,
  user,
  activeOrganization,
  organizationStatus,
  organizationError,
  onRetryOrganization,
}) {
  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1.4fr)_minmax(18rem,0.8fr)]">
      <div className="flex flex-col gap-6">
        <OrganizationContextCard
          activeOrganization={activeOrganization}
          organizationStatus={organizationStatus}
          organizationError={organizationError}
          onRetryOrganization={onRetryOrganization}
          isManager={workspace.kind === WORKSPACE_KINDS.MANAGER}
        />
        <RoleContextCard workspace={workspace} />
      </div>
      <AccountSummary user={user} />
    </div>
  )
}

function FocusedWorkspaceCard({ workspace, user }) {
  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1.3fr)_minmax(18rem,0.8fr)]">
      <Card>
        <p className="mb-2 text-xs font-semibold uppercase tracking-[0.18em] text-(--color-brand-lime)">
          {workspace.eyebrow}
        </p>
        <h2 className="mb-2 text-2xl">Access boundaries</h2>
        <ul className="flex list-disc flex-col gap-2 pl-5 text-sm text-(--color-text-primary)">
          {workspace.responsibilities.map((responsibility) => (
            <li key={responsibility}>{responsibility}</li>
          ))}
        </ul>
      </Card>
      <AccountSummary user={user} />
    </div>
  )
}

export function DashboardPage() {
  const {
    user,
    workspace,
    activeOrganization,
    organizationStatus,
    organizationError,
    refreshOrganizations,
  } = useWorkspace()
  const isOrganizerWorkspace = [
    WORKSPACE_KINDS.LOADING,
    WORKSPACE_KINDS.OWNER,
    WORKSPACE_KINDS.MANAGER,
    WORKSPACE_KINDS.ORGANIZER_WITHOUT_ORGANIZATION,
  ].includes(workspace.kind)

  return (
    <div className="mx-auto max-w-6xl">
      <header className="mb-8 max-w-3xl">
        <p className="mb-2 text-xs font-semibold uppercase tracking-[0.2em] text-(--color-brand-lime)">
          {workspace.eyebrow}
        </p>
        <h1 className="mb-3 text-4xl sm:text-5xl">{workspace.label}</h1>
        <p className="text-base text-(--color-text-muted) sm:text-lg">
          {workspace.description}
        </p>
      </header>

      {isOrganizerWorkspace ? (
        <OrganizerDashboard
          workspace={workspace}
          user={user}
          activeOrganization={activeOrganization}
          organizationStatus={organizationStatus}
          organizationError={organizationError}
          onRetryOrganization={refreshOrganizations}
        />
      ) : (
        <FocusedWorkspaceCard workspace={workspace} user={user} />
      )}

      <div className="mt-6">
        <BackendIntegrationCard />
      </div>
    </div>
  )
}
