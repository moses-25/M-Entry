import { Link, useParams } from 'react-router'
import {
  Button,
  ButtonLink,
  Card,
  Spinner,
} from '../../components/index.js'
import { formatEventDateTime } from '../events/eventPresentation.js'
import { MockPublicEventNotice } from './components/MockPublicEventNotice.jsx'
import { PublicLayout } from './PublicLayout.jsx'
import { usePublicEvent } from './usePublicEvent.js'

function PublicEventDetailContent({ eventId }) {
  const { status, event, error, reload } = usePublicEvent({ eventId })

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
        <h1 className="mb-2 text-2xl">
          {isNotFound ? 'Event not available' : 'Unable to load this event'}
        </h1>
        <p className="mb-5 text-(--color-text-muted)">
          {isNotFound
            ? (error?.message ??
              'This event is not available publicly. It may be unpublished, cancelled, or removed.')
            : (error?.message ??
              'Something went wrong while loading this public event.')}
        </p>
        <div className="flex flex-wrap gap-2">
          {!isNotFound && (
            <Button variant="secondary" onClick={reload}>
              Try again
            </Button>
          )}
          <ButtonLink to="/events" variant="secondary">
            Back to events
          </ButtonLink>
        </div>
      </Card>
    )
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem] lg:items-start">
      <article>
        <Card>
          <p className="mb-2 text-xs font-semibold uppercase tracking-[0.2em] text-(--color-brand-lime)">
            Public event
          </p>
          <h1 className="text-4xl">{event.title}</h1>

          <dl className="mt-6 grid gap-4 border-t border-(--color-border-subtle) pt-5 sm:grid-cols-2">
            <div>
              <dt className="text-xs font-semibold uppercase tracking-wide text-(--color-text-muted)">
                When
              </dt>
              <dd className="mt-1 text-(--color-text-primary)">
                <time dateTime={event.startsAt}>
                  {formatEventDateTime(event.startsAt)}
                </time>
                <span aria-hidden="true"> – </span>
                <span className="sr-only">to</span>
                <time dateTime={event.endsAt}>
                  {formatEventDateTime(event.endsAt)}
                </time>
              </dd>
            </div>
            <div>
              <dt className="text-xs font-semibold uppercase tracking-wide text-(--color-text-muted)">
                Where
              </dt>
              <dd className="mt-1 text-(--color-text-primary)">
                {event.venueName}
                <span className="mt-1 block text-sm text-(--color-text-muted)">
                  {event.venueAddress}
                </span>
              </dd>
            </div>
          </dl>

          <div className="mt-6 border-t border-(--color-border-subtle) pt-5">
            <h2 className="text-xl">About this event</h2>
            <p className="mt-2 whitespace-pre-line text-(--color-text-muted)">
              {event.description || 'No description has been provided for this event.'}
            </p>
          </div>
        </Card>
      </article>

      <aside aria-labelledby="public-ticket-heading">
        <Card>
          <h2 id="public-ticket-heading" className="text-xl">
            Getting tickets
          </h2>
          <p className="mt-2 text-sm text-(--color-text-muted)">
            Ticket selection and checkout use temporary in-memory demo state.
            Real payment confirmation must come from approved backend payment
            endpoints and provider callbacks.
          </p>
          <div className="mt-5 flex flex-col gap-2">
            <ButtonLink to={`/events/${event.eventId}/checkout`}>
              Choose tickets
            </ButtonLink>
            <ButtonLink to="/login" variant="secondary">
              Sign in
            </ButtonLink>
          </div>
        </Card>
      </aside>
    </div>
  )
}

export function PublicEventDetailPage() {
  const { eventId } = useParams()

  return (
    <PublicLayout>
      <div className="mx-auto max-w-5xl">
        <Link
          to="/events"
          className="mb-5 inline-block text-sm font-medium text-(--color-brand-lime) underline-offset-4 hover:underline"
        >
          Back to all events
        </Link>

        <MockPublicEventNotice />

        <PublicEventDetailContent key={eventId} eventId={eventId} />
      </div>
    </PublicLayout>
  )
}
