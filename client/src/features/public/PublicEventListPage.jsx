import { Link } from 'react-router'
import { Button, ButtonLink, Card, Spinner } from '../../components/index.js'
import { formatEventDateTime } from '../events/eventPresentation.js'
import { MockPublicEventNotice } from './components/MockPublicEventNotice.jsx'
import { PublicLayout } from './PublicLayout.jsx'
import { usePublicEvents } from './usePublicEvents.js'

function PublicEventCard({ event }) {
  return (
    <li>
      <Card className="flex h-full flex-col">
        <div className="flex-1">
          <p className="text-xs font-semibold uppercase tracking-wide text-(--color-brand-lime)">
            Published event
          </p>
          <h2 className="mt-2 text-2xl">
            <Link
              to={`/events/${event.eventId}`}
              className="underline-offset-4 hover:text-(--color-brand-lime) hover:underline"
            >
              {event.title}
            </Link>
          </h2>
          <dl className="mt-4 grid gap-2 text-sm">
            <div>
              <dt className="font-semibold text-(--color-text-primary)">When</dt>
              <dd className="mt-0.5 text-(--color-text-muted)">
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
              <dt className="font-semibold text-(--color-text-primary)">Where</dt>
              <dd className="mt-0.5 text-(--color-text-muted)">
                {event.venueName} · {event.venueAddress}
              </dd>
            </div>
          </dl>
          {event.description && (
            <p className="mt-4 text-sm text-(--color-text-muted)">
              {event.description}
            </p>
          )}
        </div>
        <div className="mt-5">
          <ButtonLink
            to={`/events/${event.eventId}`}
            variant="secondary"
            size="sm"
          >
            View event details
          </ButtonLink>
        </div>
      </Card>
    </li>
  )
}

function PublicEventListContent() {
  const { status, events, error, reload } = usePublicEvents()

  if (status === 'loading') {
    return (
      <Card>
        <div className="flex items-center gap-3 text-(--color-text-muted)">
          <Spinner label="Loading public events" />
          <p role="status">Loading public events…</p>
        </div>
      </Card>
    )
  }

  if (status === 'error') {
    return (
      <Card role="alert">
        <h2 className="mb-2 text-xl">Unable to load public events</h2>
        <p className="mb-4 text-(--color-text-muted)">
          {error?.message ??
            'Something went wrong while loading published events.'}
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
        <h2 className="mb-2 text-xl">No published events right now</h2>
        <p className="mb-5 max-w-2xl text-(--color-text-muted)">
          Events appear here after organizers publish them. Check back later
          for upcoming experiences.
        </p>
        <ButtonLink to="/" variant="secondary">
          Back to home
        </ButtonLink>
      </Card>
    )
  }

  return (
    <ul className="grid gap-5 md:grid-cols-2">
      {events.map((event) => (
        <PublicEventCard key={event.eventId} event={event} />
      ))}
    </ul>
  )
}

export function PublicEventListPage() {
  return (
    <PublicLayout>
      <div className="mx-auto max-w-5xl">
        <header className="mb-6">
          <p className="mb-2 text-xs font-semibold uppercase tracking-[0.2em] text-(--color-brand-lime)">
            Public events
          </p>
          <h1 className="mb-3 text-4xl">Discover events</h1>
          <p className="max-w-2xl text-(--color-text-muted)">
            Browse events published by organizers. Only currently published
            events are shown here.
          </p>
        </header>

        <MockPublicEventNotice />
        <PublicEventListContent />
      </div>
    </PublicLayout>
  )
}
