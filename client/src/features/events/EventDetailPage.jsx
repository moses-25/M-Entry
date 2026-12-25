import { Link, useLocation, useParams } from 'react-router'
import {
  Badge,
  Button,
  ButtonLink,
  Card,
  Spinner,
} from '../../components/index.js'
import { useWorkspace } from '../app-shell/useWorkspace.js'
import { MockEventNotice } from './components/MockEventNotice.jsx'
import { EventLifecycleActions } from './components/EventLifecycleActions.jsx'
import {
  canEditEvent,
  formatEventDateTime,
  getEventStatusBadgeVariant,
  getEventStatusLabel,
} from './eventPresentation.js'
import { useOrganizationEvent } from './useOrganizationEvent.js'

function EventDetailContent({
  userId,
  organizationId,
  eventId,
  organizationName,
}) {
  const location = useLocation()
  const { status, event, error, reload, replaceEvent } =
    useOrganizationEvent({
      userId,
      organizationId,
      eventId,
    })

  if (status === 'loading') {
    return (
      <Card>
        <div className="flex items-center gap-3 text-(--color-text-muted)">
          <Spinner label="Loading event details" />
          <p role="status">Loading event details…</p>
        </div>
      </Card>
    )
  }

  if (status === 'error') {
    const isNotFound = error?.status === 404
    return (
      <Card role={isNotFound ? undefined : 'alert'}>
        <h2 className="mb-2 text-2xl">
          {isNotFound ? 'Event not found' : 'Unable to load this event'}
        </h2>
        <p className="mb-5 text-(--color-text-muted)">
          {isNotFound
            ? `This event does not exist in ${organizationName} or is no longer available there.`
            : (error?.message ??
              'Something went wrong while loading the event details.')}
        </p>
        <div className="flex flex-wrap gap-2">
          {!isNotFound && (
            <Button variant="secondary" onClick={reload}>
              Try again
            </Button>
          )}
          <ButtonLink to="/app/events" variant="secondary">
            Back to events
          </ButtonLink>
        </div>
      </Card>
    )
  }

  const editable = canEditEvent(event)

  return (
    <>
      {typeof location.state?.notice === 'string' && (
        <p
          role="status"
          className="mb-6 rounded-(--radius-md) border border-(--color-success) bg-(--color-success)/15 px-4 py-3 text-sm text-(--color-success)"
        >
          {location.state.notice}
        </p>
      )}

      <Card>
        <div className="mb-6 flex flex-col gap-5 border-b border-(--color-border-subtle) pb-6 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0">
            <p className="mb-2 text-xs font-semibold uppercase tracking-[0.18em] text-(--color-brand-lime)">
              Event details
            </p>
            <div className="flex flex-wrap items-center gap-3">
              <h2 className="text-3xl sm:text-4xl">{event.title}</h2>
              <Badge variant={getEventStatusBadgeVariant(event.status)}>
                {getEventStatusLabel(event.status)}
              </Badge>
            </div>
            <p className="mt-3 text-sm text-(--color-text-muted)">
              {organizationName}
            </p>
          </div>
          <div className="flex flex-wrap gap-2 self-start">
            <ButtonLink
              to={`/app/events/${event.eventId}/ticket-tiers`}
              variant="secondary"
            >
              Ticket categories
            </ButtonLink>
            {editable && (
              <ButtonLink to={`/app/events/${event.eventId}/edit`}>
                Edit event
              </ButtonLink>
            )}
          </div>
        </div>

        <section aria-labelledby="event-description-heading" className="mb-6">
          <h2
            id="event-description-heading"
            className="mb-2 text-lg font-semibold"
          >
            Description
          </h2>
          <p className="whitespace-pre-line text-(--color-text-primary)">
            {event.description || 'No description has been provided yet.'}
          </p>
        </section>

        <dl className="grid gap-5 border-t border-(--color-border-subtle) pt-6 sm:grid-cols-2">
          <div>
            <dt className="text-xs font-semibold uppercase tracking-wide text-(--color-text-muted)">
              Starts
            </dt>
            <dd className="mt-1 text-(--color-text-primary)">
              <time dateTime={event.startsAt}>
                {formatEventDateTime(event.startsAt)}
              </time>
            </dd>
          </div>
          <div>
            <dt className="text-xs font-semibold uppercase tracking-wide text-(--color-text-muted)">
              Ends
            </dt>
            <dd className="mt-1 text-(--color-text-primary)">
              <time dateTime={event.endsAt}>
                {formatEventDateTime(event.endsAt)}
              </time>
            </dd>
          </div>
          <div>
            <dt className="text-xs font-semibold uppercase tracking-wide text-(--color-text-muted)">
              Venue
            </dt>
            <dd className="mt-1 text-(--color-text-primary)">
              {event.venueName}
            </dd>
          </div>
          <div>
            <dt className="text-xs font-semibold uppercase tracking-wide text-(--color-text-muted)">
              Address
            </dt>
            <dd className="mt-1 text-(--color-text-primary)">
              {event.venueAddress}
            </dd>
          </div>
        </dl>

        {!editable && (
          <p className="mt-6 border-t border-(--color-border-subtle) pt-4 text-sm text-(--color-text-muted)">
            This event is marked {getEventStatusLabel(event.status).toLowerCase()}{' '}
            and is read-only.
          </p>
        )}
      </Card>

      <div className="mt-6">
        <EventLifecycleActions
          event={event}
          userId={userId}
          organizationId={organizationId}
          onEventUpdated={replaceEvent}
        />
      </div>
    </>
  )
}

export function EventDetailPage() {
  const { eventId } = useParams()
  const { user, activeOrganization } = useWorkspace()

  if (!activeOrganization) {
    return (
      <div className="mx-auto max-w-6xl">
        <Card>
          <h1 className="mb-2 text-2xl">Organization access required</h1>
          <p className="text-(--color-text-muted)">
            Select an active organization membership to view event details.
          </p>
        </Card>
      </div>
    )
  }

  return (
    <div className="mx-auto max-w-5xl">
      <Link
        to="/app/events"
        className="mb-5 inline-block text-sm font-medium text-(--color-brand-lime) underline-offset-4 hover:underline"
      >
        Back to events
      </Link>

      <header className="mb-6">
        <p className="mb-2 text-xs font-semibold uppercase tracking-[0.2em] text-(--color-brand-lime)">
          Organizer events
        </p>
        <h1 className="text-4xl">Event overview</h1>
      </header>

      <MockEventNotice />

      <EventDetailContent
        key={`${activeOrganization.organizationId}:${eventId}`}
        userId={user.userId}
        organizationId={activeOrganization.organizationId}
        eventId={eventId}
        organizationName={activeOrganization.organizationName}
      />
    </div>
  )
}
