import { Link } from 'react-router'
import {
  Badge,
  Button,
  ButtonLink,
  Card,
  Spinner,
} from '../../components/index.js'
import { useWorkspace } from '../app-shell/useWorkspace.js'
import { MockEventNotice } from './components/MockEventNotice.jsx'
import {
  canEditEvent,
  formatEventDateTime,
  getEventStatusBadgeVariant,
  getEventStatusLabel,
} from './eventPresentation.js'
import { useOrganizationEvents } from './useOrganizationEvents.js'

function EventListItem({ event }) {
  return (
    <li className="flex flex-col gap-4 p-5 sm:p-6 lg:flex-row lg:items-center lg:justify-between">
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="text-xl">
            <Link
              to={`/app/events/${event.eventId}`}
              className="underline-offset-4 hover:text-(--color-brand-lime) hover:underline"
            >
              {event.title}
            </Link>
          </h2>
          <Badge variant={getEventStatusBadgeVariant(event.status)}>
            {getEventStatusLabel(event.status)}
          </Badge>
        </div>
        <p className="mt-2 text-sm text-(--color-text-primary)">
          <time dateTime={event.startsAt}>
            {formatEventDateTime(event.startsAt)}
          </time>
          <span aria-hidden="true"> – </span>
          <span className="sr-only">to</span>
          <time dateTime={event.endsAt}>
            {formatEventDateTime(event.endsAt)}
          </time>
        </p>
        <p className="mt-1 text-sm text-(--color-text-muted)">
          {event.venueName} · {event.venueAddress}
        </p>
      </div>

      <div className="flex shrink-0 flex-wrap gap-2">
        <ButtonLink
          to={`/app/events/${event.eventId}`}
          variant="secondary"
          size="sm"
        >
          View details
        </ButtonLink>
        {canEditEvent(event) && (
          <ButtonLink
            to={`/app/events/${event.eventId}/edit`}
            variant="ghost"
            size="sm"
          >
            Edit
          </ButtonLink>
        )}
      </div>
    </li>
  )
}

function EventListContent({ userId, organizationId, organizationName }) {
  const { status, events, error, reload } = useOrganizationEvents({
    userId,
    organizationId,
  })

  if (status === 'loading') {
    return (
      <Card>
        <div className="flex items-center gap-3 text-(--color-text-muted)">
          <Spinner label="Loading organization events" />
          <p role="status">Loading events…</p>
        </div>
      </Card>
    )
  }

  if (status === 'error') {
    return (
      <Card role="alert">
        <h2 className="mb-2 text-xl">Unable to load events</h2>
        <p className="mb-4 text-(--color-text-muted)">
          {error?.message ??
            'Something went wrong while loading this organization’s events.'}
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
        <h2 className="mb-2 text-xl">No events yet</h2>
        <p className="mb-5 max-w-2xl text-(--color-text-muted)">
          Create the first event for {organizationName}. New events start as
          drafts until they are published.
        </p>
        <ButtonLink to="/app/events/new">Create event</ButtonLink>
      </Card>
    )
  }

  return (
    <Card
      as="section"
      padding="none"
      aria-label={`Events for ${organizationName}`}
    >
      <ul className="divide-y divide-(--color-border-subtle)">
        {events.map((event) => (
          <EventListItem key={event.eventId} event={event} />
        ))}
      </ul>
    </Card>
  )
}

export function EventListPage() {
  const { user, activeOrganization } = useWorkspace()

  if (!activeOrganization) {
    return (
      <div className="mx-auto max-w-6xl">
        <Card>
          <h1 className="mb-2 text-2xl">No active organization selected</h1>
          <p className="text-(--color-text-muted)">
            Select an active organization membership to manage events.
          </p>
        </Card>
      </div>
    )
  }

  return (
    <div className="mx-auto max-w-6xl">
      <header className="mb-8 flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
        <div className="max-w-2xl">
          <p className="mb-2 text-xs font-semibold uppercase tracking-[0.2em] text-(--color-brand-lime)">
            Organizer events
          </p>
          <h1 className="mb-3 text-4xl sm:text-5xl">Events</h1>
          <p className="text-base text-(--color-text-muted) sm:text-lg">
            Create and manage events for{' '}
            {activeOrganization.organizationName}.
          </p>
        </div>
        <ButtonLink to="/app/events/new" className="self-start sm:self-auto">
          Create event
        </ButtonLink>
      </header>

      <MockEventNotice />

      <EventListContent
        key={activeOrganization.organizationId}
        userId={user.userId}
        organizationId={activeOrganization.organizationId}
        organizationName={activeOrganization.organizationName}
      />
    </div>
  )
}
