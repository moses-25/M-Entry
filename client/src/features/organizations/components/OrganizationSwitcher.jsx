import { useId } from 'react'
import { Badge, Button, Spinner } from '../../../components/index.js'
import { ORGANIZATION_STATUS } from '../organizationContext.js'
import { useOrganizations } from '../useOrganizations.js'

const roleVariant = {
  OWNER: 'lime',
  MANAGER: 'cobalt',
}

export function OrganizationSwitcher({ showHint = false }) {
  const inputId = useId()
  const hintId = useId()
  const errorId = useId()
  const {
    status,
    organizations,
    activeOrganization,
    switchingOrganizationId,
    error,
    notice,
    selectOrganization,
    refreshOrganizations,
    clearError,
  } = useOrganizations()

  const isSwitching = switchingOrganizationId !== null

  if (status === ORGANIZATION_STATUS.LOADING) {
    return (
      <div className="flex items-center gap-3 text-sm text-(--color-text-muted)">
        <Spinner size="sm" label="Loading organizations" />
        <span role="status">Loading organizations…</span>
      </div>
    )
  }

  if (status === ORGANIZATION_STATUS.ERROR) {
    return (
      <div
        role="alert"
        className="flex flex-col gap-3 rounded-(--radius-md) border border-(--color-danger) bg-(--color-danger-badge-bg) px-4 py-3 text-sm text-(--color-danger-badge-text) sm:flex-row sm:items-center sm:justify-between"
      >
        <p>{error}</p>
        <Button
          type="button"
          variant="secondary"
          size="sm"
          onClick={refreshOrganizations}
        >
          Try again
        </Button>
      </div>
    )
  }

  if (status === ORGANIZATION_STATUS.IDLE || organizations.length === 0) {
    return (
      <div>
        <p className="text-sm font-medium text-(--color-text-primary)">
          No active organization memberships
        </p>
        <p className="mt-1 text-sm text-(--color-text-muted)">
          Organization workspaces are unavailable for this account. Attendee
          tickets and usher check-in use their own access assignments.
        </p>
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <label
          htmlFor={inputId}
          className="text-xs font-semibold uppercase tracking-wide text-(--color-text-muted)"
        >
          Active organization
        </label>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={refreshOrganizations}
          disabled={isSwitching}
        >
          Refresh
        </Button>
      </div>

      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
        <select
          id={inputId}
          value={activeOrganization?.organizationId ?? ''}
          onChange={(event) => selectOrganization(event.target.value)}
          disabled={isSwitching}
          aria-describedby={error ? errorId : showHint ? hintId : undefined}
          className="h-10 w-full rounded-(--radius-md) border border-(--color-border-control) bg-(--color-surface-raised) px-3 text-(--color-text-primary) transition-colors duration-(--duration-fast) hover:border-(--color-info) focus:border-(--color-info) disabled:cursor-not-allowed disabled:opacity-50 sm:max-w-sm"
        >
          {organizations.map((organization) => (
            <option
              key={organization.organizationId}
              value={organization.organizationId}
            >
              {organization.organizationName}
            </option>
          ))}
        </select>
        {activeOrganization && (
          <Badge variant={roleVariant[activeOrganization.organizationRole]}>
            {activeOrganization.organizationRole}
          </Badge>
        )}
        {isSwitching && (
          <span
            role="status"
            className="inline-flex items-center gap-2 text-sm text-(--color-text-muted)"
          >
            <Spinner size="sm" label="Switching organization" />
            Switching…
          </span>
        )}
      </div>

      {showHint && (
        <p id={hintId} className="text-sm text-(--color-text-muted)">
          Organization-scoped views use this selection. The backend validates
          membership and permissions on every request.
        </p>
      )}

      {notice && (
        <p role="status" className="text-sm text-(--color-text-muted)">
          {notice}
        </p>
      )}

      {error && (
        <div
          id={errorId}
          role="alert"
          className="flex flex-wrap items-center justify-between gap-2 rounded-(--radius-md) border border-(--color-danger) bg-(--color-danger-badge-bg) px-3 py-2 text-sm text-(--color-danger-badge-text)"
        >
          <p>{error}</p>
          <Button type="button" variant="ghost" size="sm" onClick={clearError}>
            Dismiss
          </Button>
        </div>
      )}
    </div>
  )
}
