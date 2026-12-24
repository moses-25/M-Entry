import { Badge, Button, Card, Spinner } from '../../components/index.js'
import { useBackendIntegrationStatus } from './useBackendIntegrationStatus.js'

const STATUS_PRESENTATION = Object.freeze({
  healthy: { label: 'Healthy', variant: 'success' },
  ready: { label: 'Ready', variant: 'success' },
  not_ready: { label: 'Not ready', variant: 'warning' },
  unavailable: { label: 'Unavailable', variant: 'danger' },
})

function getStatusPresentation(status) {
  return (
    STATUS_PRESENTATION[status] ?? {
      label: 'Unknown',
      variant: 'default',
    }
  )
}

function StatusRow({ label, endpoint, result }) {
  const presentation = getStatusPresentation(result?.status)

  return (
    <div className="rounded-(--radius-md) border border-(--color-border-subtle) p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-sm font-semibold text-(--color-text-primary)">
          {label}
        </h3>
        <Badge variant={presentation.variant}>{presentation.label}</Badge>
      </div>
      <p className="mt-2 text-sm text-(--color-text-muted)">
        {result?.message ?? 'No status returned.'}
      </p>
      <p className="mt-2 text-xs text-(--color-text-muted)">
        <code>{endpoint}</code>
      </p>
    </div>
  )
}

export function BackendIntegrationCard() {
  const { status, result, reload } = useBackendIntegrationStatus()

  return (
    <Card as="section" aria-labelledby="backend-integration-heading">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="mb-1 text-xs font-semibold uppercase tracking-[0.18em] text-(--color-brand-lime)">
            Live API connection
          </p>
          <h2 id="backend-integration-heading" className="text-xl">
            Backend integration status
          </h2>
        </div>
        {status === 'ready' && (
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={reload}
          >
            Check again
          </Button>
        )}
      </div>

      {status === 'loading' ? (
        <div className="mt-4 flex items-center gap-3 text-(--color-text-muted)">
          <Spinner label="Checking backend availability" />
          <p role="status">Checking backend health and readiness…</p>
        </div>
      ) : (
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <StatusRow
            label="API liveness"
            endpoint="GET /health"
            result={result?.health}
          />
          <StatusRow
            label="API readiness"
            endpoint="GET /ready"
            result={result?.readiness}
          />
        </div>
      )}

      <p className="mt-4 border-t border-(--color-border-subtle) pt-4 text-sm text-(--color-text-muted)">
        Only liveness and readiness endpoints are exposed by the backend. Event,
        organization, checkout, ticket, and check-in workflows remain
        development-only mock data until their contracts are implemented and
        approved.
      </p>
    </Card>
  )
}
