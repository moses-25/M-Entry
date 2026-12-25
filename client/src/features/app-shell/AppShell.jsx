import { useEffect, useRef, useState } from 'react'
import { Link, NavLink, Outlet, useLocation } from 'react-router'
import { API_FORBIDDEN_EVENT } from '../../api/index.js'
import { Badge, Button, SkipLink } from '../../components/index.js'
import { OrganizationSwitcher } from '../organizations/components/OrganizationSwitcher.jsx'
import { WORKSPACE_KINDS } from './workspaceContext.js'
import { useWorkspace } from './useWorkspace.js'

function Brand() {
  return (
    <Link
      to="/app"
      className="font-display text-3xl font-black uppercase tracking-tight"
    >
      M-<span className="text-(--color-brand-lime)">ENTRY</span>
    </Link>
  )
}

function NavigationLinks({ navigation, onNavigate }) {
  if (navigation.length === 0) {
    return null
  }

  return (
    <nav aria-label="Workspace navigation">
      <ul className="flex flex-col gap-1">
        {navigation.map((item) => (
          <li key={item.to}>
            <NavLink
              to={item.to}
              end={item.end}
              onClick={onNavigate}
              className={({ isActive }) =>
                [
                  'flex items-center justify-between rounded-(--radius-md) border px-3 py-2 text-sm font-medium transition-colors duration-(--duration-fast)',
                  isActive
                    ? 'border-(--color-brand-lime) bg-(--color-lime-badge-bg) text-(--color-brand-lime)'
                    : 'border-transparent text-(--color-text-primary) hover:bg-(--color-surface-raised)',
                ].join(' ')
              }
            >
              {item.label}
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  )
}

function SidebarContent({
  workspace,
  navigation,
  user,
  onNavigate,
  onLogout,
}) {
  const showOrganizationContext = workspace.organizationScoped
  const roleBadgeVariant =
    workspace.kind === WORKSPACE_KINDS.OWNER
      ? 'lime'
      : workspace.kind === WORKSPACE_KINDS.MANAGER
        ? 'cobalt'
        : 'default'

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="border-b border-(--color-border-subtle) px-5 py-5">
        <Brand />
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-(--color-text-muted)">
            {workspace.label}
          </p>
          <Badge variant={roleBadgeVariant}>{workspace.roleCode}</Badge>
        </div>
      </div>

      {showOrganizationContext && (
        <div className="border-b border-(--color-border-subtle) px-5 py-4">
          <OrganizationSwitcher />
        </div>
      )}

      <div className="flex-1 overflow-y-auto px-3 py-4">
        <NavigationLinks navigation={navigation} onNavigate={onNavigate} />
      </div>

      <div className="border-t border-(--color-border-subtle) px-5 py-4">
        <p className="truncate text-sm font-semibold text-(--color-text-primary)">
          {user.firstName} {user.lastName}
        </p>
        <p className="truncate text-xs text-(--color-text-muted)">
          {user.email}
        </p>
        <Button
          type="button"
          variant="secondary"
          size="sm"
          className="mt-3 w-full"
          onClick={() => {
            onNavigate?.()
            onLogout()
          }}
        >
          Sign out
        </Button>
      </div>
    </div>
  )
}

export function AppShell() {
  const [menuPathname, setMenuPathname] = useState(null)
  const [forbiddenMessage, setForbiddenMessage] = useState(null)
  const menuButtonRef = useRef(null)
  const { pathname } = useLocation()
  const menuOpen = menuPathname === pathname
  const { user, logout, workspace, navigation } = useWorkspace()

  useEffect(() => {
    const handleForbidden = () => {
      setForbiddenMessage(
        'You do not have permission to perform that action. Nothing was changed.',
      )
    }
    window.addEventListener(API_FORBIDDEN_EVENT, handleForbidden)
    return () => window.removeEventListener(API_FORBIDDEN_EVENT, handleForbidden)
  }, [])

  useEffect(() => {
    if (!menuOpen) {
      return undefined
    }
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        setMenuPathname(null)
        menuButtonRef.current?.focus()
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [menuOpen])

  return (
    <div className="min-h-svh lg:flex">
      <SkipLink />
      <aside className="sticky top-0 hidden h-svh w-64 shrink-0 border-r border-(--color-border-subtle) bg-(--color-surface-card) lg:flex lg:flex-col">
        <SidebarContent
          workspace={workspace}
          navigation={navigation}
          user={user}
          onLogout={logout}
        />
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-(--color-border-subtle) bg-(--color-surface-primary) px-4 lg:hidden">
          <Brand />
          <Button
            ref={menuButtonRef}
            type="button"
            variant="secondary"
            size="sm"
            aria-expanded={menuOpen}
            aria-controls="mobile-workspace-navigation"
            onClick={() =>
              setMenuPathname((current) =>
                current === pathname ? null : pathname,
              )
            }
          >
            {menuOpen ? 'Close' : 'Menu'}
          </Button>
        </header>

        {menuOpen && (
          <div
            id="mobile-workspace-navigation"
            className="border-b border-(--color-border-subtle) bg-(--color-surface-card) lg:hidden"
          >
            <div className="max-h-[calc(100svh-4rem)] overflow-y-auto">
              <SidebarContent
                workspace={workspace}
                navigation={navigation}
                user={user}
                onNavigate={() => setMenuPathname(null)}
                onLogout={logout}
              />
            </div>
          </div>
        )}

        <main
          id="main-content"
          tabIndex={-1}
          className="flex-1 px-4 py-6 focus:outline-none sm:px-6 lg:px-8 lg:py-8"
        >
          {forbiddenMessage && (
            <div
              role="alert"
              className="mx-auto mb-6 flex max-w-6xl flex-wrap items-center justify-between gap-3 rounded-(--radius-md) border border-(--color-danger) bg-(--color-danger-badge-bg) px-4 py-3 text-sm text-(--color-danger-badge-text)"
            >
              <p>{forbiddenMessage}</p>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => setForbiddenMessage(null)}
              >
                Dismiss
              </Button>
            </div>
          )}
          <Outlet />
        </main>

        <footer className="border-t border-(--color-border-subtle) px-4 py-4 text-xs text-(--color-text-muted) sm:px-6 lg:px-8">
          <p>
            Navigation and dashboards reflect API-provided context for usability
            only. FastAPI remains authoritative for authentication and
            authorization.
          </p>
        </footer>
      </div>
    </div>
  )
}
