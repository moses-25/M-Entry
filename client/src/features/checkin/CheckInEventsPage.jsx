import {
  Badge,
  Button,
  ButtonLink,
  Card,
  Spinner,
} from '../../components/index.js'
import { useWorkspace } from '../app-shell/useWorkspace.js'
import {
  formatEventDateTime,
  getEventStatusBadgeVariant,
  getEventStatusLabel,
} from '../events/eventPresentation.js'
import { MockCheckInNotice } from './components/MockCheckInNotice.jsx'
import { useMyCheckInEvents } from './useMyCheckInEvents.js'

function AssignedEventCard({ event }) {
  return (
    <li>
      <Card>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-xs font-semibold uppercase tracking-wide text-(--color-text-muted)">
              Assigned as usher
            </p>
            <h2 className="mt-1 text-xl">{event.title}</h2>
          </div>
          <div className="flex flex-wrap gap-2">
            <Badge variant={getEventStatusBadgeVariant(event.eventStatus)}>
              {getEventStatusLabel(event.eventStatus)}
            </Badge>
            <Badge variant={event.checkInAvailable ? 'lime' : 'warning'}>
              {event.checkInAvailable
                ? 'Check-in available'
                : 'Check-in unavailable'}
            </Badge>
          </div>
        </div>

        <dl className="mt-4 grid gap-3 border-t border-(--color-border-subtle) pt-4 text-sm sm:grid-cols-2">
          <div>
            <dt className="text-(--color-text-muted)">When</dt>
            <dd className="mt-0.5">
              <time dateTime={event.startsAt}>
                {formatEventDateTime(event.startsAt)}
              </time>
              <span aria-hidden="true"> – </span>
              <time dateTime={event.endsAt}>
                {formatEventDateTime(event.endsAt)}
              </time>
            </dd>
          </div>
          <div>
            <dt className="text-(--color-text-muted)">Where</dt>
            <dd className="mt-0.5">
              {event.venueName} · {event.venueAddress}
            </dd>
          </div>
        </dl>

        <div className="mt-5">
          {event.checkInAvailable ? (
            <ButtonLink to={`/app/check-in/${event.eventId}`} size="sm">
              Open check-in
            </ButtonLink>
          ) : (
            <p className="text-sm text-(--color-text-muted)">
              This task is visible from your assignment, but the event is not
              currently open for check-in.
            </p>
          )}
        </div>
      </Card>
    </li>
  )
}

function CheckInEventsContent({ userId }) {
  const { status, events, error, reload } = useMyCheckInEvents({ userId })

  if (status === 'loading') {
    return (
      <Card>
        <div className="flex items-center gap-3 text-(--color-text-muted)">
          <Spinner label="Loading check-in assignments" />
          <p role="status">Loading check-in assignments…</p>
        </div>
      </Card>
    )
  }

  if (status === 'error') {
    return (
      <Card role="alert">
        <h2 className="mb-2 text-xl">Unable to load check-in tasks</h2>
        <p className="mb-4 text-(--color-text-muted)">
          {error?.message ??
            'Something went wrong while loading your assigned events.'}
        </p>
        <Button variant="secondary" onClick={reload}>
          Try again
        </Button>
      </Card>
    )
  }

  if (events.length === 0) {
    return (
      <Card>
        <h2 className="mb-2 text-xl">No assigned check-in events</h2>
        <p className="mb-5 max-w-2xl text-(--color-text-muted)">
          Check-in tools are limited to events assigned to your usher account.
          No active usher assignments are available right now.
        </p>
        <ButtonLink to="/app" variant="secondary">
          Back to overview
        </ButtonLink>
      </Card>
    )
  }

  return (
    <section aria-labelledby="assigned-checkin-heading">
      <h2 id="assigned-checkin-heading" className="sr-only">
        Assigned check-in events
      </h2>
      <ul className="grid gap-4 md:grid-cols-2">
        {events.map((event) => (
          <AssignedEventCard key={event.eventId} event={event} />
        ))}
      </ul>
    </section>
  )
}

export function CheckInEventsPage() {
  const { user } = useWorkspace()

  return (
    <div className="mx-auto max-w-6xl">
      <header className="mb-6">
        <p className="mb-2 text-xs font-semibold uppercase tracking-[0.2em] text-(--color-brand-lime)">
          Usher access
        </p>
        <h1 className="mb-3 text-4xl">Assigned check-in events</h1>
        <p className="max-w-3xl text-(--color-text-muted)">
          Open only the events assigned to your account. Ticket validity and
          entry acceptance are decided by the check-in service.
        </p>
      </header>

      <MockCheckInNotice />

      <CheckInEventsContent key={user.userId} userId={user.userId} />
    </div>
  )
}
