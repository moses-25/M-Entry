import { Badge, Button, Card, Container } from '../../components/index.js'
import { OrganizationSwitcher } from '../organizations/components/OrganizationSwitcher.jsx'
import { useAuth } from './useAuth.js'

export function SessionPage() {
  const { user, expiresAt, logout } = useAuth()

  if (!user) {
    return null
  }

  const expiresLabel = expiresAt
    ? new Date(expiresAt).toLocaleTimeString([], {
        hour: '2-digit',
        minute: '2-digit',
      })
    : ''

  return (
    <main className="flex flex-1 items-center py-10 sm:py-16">
      <Container>
        <div className="mx-auto max-w-3xl">
          <Card padding="md">
            <p className="mb-3 text-xs font-semibold uppercase tracking-[0.2em] text-(--color-brand-lime)">
              Authenticated entry
            </p>
            <h1 className="mb-3 text-4xl font-black uppercase tracking-tight text-white sm:text-5xl">
              Welcome, {user.firstName}
            </h1>
            <p className="mb-6 max-w-2xl text-(--color-text-muted)">
              You have reached a protected route. This placeholder verifies the
              authentication context until the role-aware application shell is
              implemented in #218.
            </p>

            <div
              role="note"
              className="mb-6 rounded-(--radius-md) border border-(--color-brand-cobalt) bg-(--color-cobalt-badge-bg) px-4 py-3 text-sm text-(--color-cobalt-badge-text)"
            >
              Mock session is held in memory only. Reloading the page clears
              the session, and no token or credential is stored in the browser.
            </div>

            <dl className="mb-6 grid gap-4 sm:grid-cols-2">
              <div>
                <dt className="text-xs font-semibold uppercase tracking-wide text-(--color-text-muted)">
                  Email
                </dt>
                <dd className="mt-1 text-(--color-text-primary)">
                  {user.email}
                </dd>
              </div>
              <div>
                <dt className="text-xs font-semibold uppercase tracking-wide text-(--color-text-muted)">
                  Phone
                </dt>
                <dd className="mt-1 text-(--color-text-primary)">
                  {user.phoneNumber}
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
                  Mock session expires
                </dt>
                <dd className="mt-1 text-(--color-text-primary)">
                  {expiresLabel}
                </dd>
              </div>
            </dl>

            <div className="mb-8">
              <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-(--color-text-muted)">
                Roles
              </h2>
              <div className="flex flex-wrap gap-2">
                {user.roles.map((role) => (
                  <Badge key={role} variant="lime">
                    {role}
                  </Badge>
                ))}
              </div>
            </div>

            <section className="mb-8 border-t border-(--color-border-subtle) pt-6">
              <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-(--color-text-muted)">
                Organization context
              </h2>
              <OrganizationSwitcher showHint />
            </section>

            <div className="flex flex-col gap-4 border-t border-(--color-border-subtle) pt-6 sm:flex-row sm:items-center sm:justify-between">
              <p className="max-w-xl text-sm text-(--color-text-muted)">
                This route guard only controls frontend navigation. FastAPI
                remains authoritative for authentication and authorization.
              </p>
              <Button variant="secondary" onClick={logout}>
                Sign out
              </Button>
            </div>
          </Card>
        </div>
      </Container>
    </main>
  )
}
