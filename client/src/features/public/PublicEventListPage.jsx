/**
 * PublicEventListPage — WF-01 Attendee Home / Discover Events
 *
 * Displays all currently published events in a responsive grid.
 * Only shows data returned by the public event service — no images,
 * prices, categories, search or filters are invented here.
 *
 * Grid breakpoints (WF-01 reference):
 *   mobile  (<768 px)   1 column
 *   tablet  (≥768 px)   2 columns
 *   desktop (≥1280 px)  3 columns
 *
 * Data constraints:
 *   Only published events are surfaced (enforced by listPublicEvents).
 *   Internal fields (organizationId, status) are not present in the view.
 */
import { Link } from 'react-router'
import { Alert, Button, ButtonLink, Card, Spinner } from '../../components/index.js'
import { formatEventDateTime } from '../events/eventPresentation.js'
import { MockPublicEventNotice } from './components/MockPublicEventNotice.jsx'
import { PublicLayout } from './PublicLayout.jsx'
import { usePublicEvents } from './usePublicEvents.js'

// ---------------------------------------------------------------------------
// Event card — one published event in the grid
// ---------------------------------------------------------------------------

function PublicEventCard({ event }) {
  const detailPath = `/events/${event.eventId}`

  return (
    <li className="flex">
      {/*
        Card fills the list item so all cards in a row share the same height.
        flex-col + flex-1 on the content pushes the CTA to the bottom.
      */}
      <Card padding="none" className="flex w-full flex-col overflow-hidden">
        {/* ── Card body ── */}
        <div className="flex flex-1 flex-col p-5">
          {/* Event title — links to detail page */}
          <h2 className="text-xl leading-snug">
            <Link
              to={detailPath}
              className="text-(--color-white) underline-offset-4 hover:text-(--color-brand-lime) hover:underline"
            >
              {event.title}
            </Link>
          </h2>

          {/* Key facts — date and venue */}
          <dl className="mt-3 flex flex-col gap-1.5 text-sm">
            <div>
              <dt className="sr-only">Date</dt>
              <dd className="flex items-start gap-2 text-(--color-text-primary)">
                {/* Calendar icon — decorative */}
                <svg className="mt-0.5 h-4 w-4 shrink-0 text-(--color-brand-lime)" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
                  <rect x="1.5" y="2.5" width="13" height="12" rx="1.5" />
                  <path d="M1.5 6.5h13M5 1v3M11 1v3" />
                </svg>
                <span>
                  <time dateTime={event.startsAt}>
                    {formatEventDateTime(event.startsAt)}
                  </time>
                  <span aria-hidden="true"> – </span>
                  <span className="sr-only">to </span>
                  <time dateTime={event.endsAt}>
                    {formatEventDateTime(event.endsAt)}
                  </time>
                </span>
              </dd>
            </div>

            <div>
              <dt className="sr-only">Venue</dt>
              <dd className="flex items-start gap-2">
                {/* Location pin icon — decorative */}
                <svg className="mt-0.5 h-4 w-4 shrink-0 text-(--color-brand-lime)" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
                  <path d="M8 1.5a4.5 4.5 0 0 1 4.5 4.5c0 3.5-4.5 8.5-4.5 8.5S3.5 9.5 3.5 6A4.5 4.5 0 0 1 8 1.5Z" />
                  <circle cx="8" cy="6" r="1.5" />
                </svg>
                <span>
                  <span className="text-(--color-text-primary)">{event.venueName}</span>
                  {event.venueAddress && (
                    <span className="ml-1 text-(--color-text-muted)">· {event.venueAddress}</span>
                  )}
                </span>
              </dd>
            </div>
          </dl>

          {/* Description — trimmed to 3 lines to maintain grid rhythm */}
          {event.description && (
            <p className="mt-3 line-clamp-3 text-sm text-(--color-text-muted)">
              {event.description}
            </p>
          )}
        </div>

        {/* ── Card footer — CTA flush to bottom ── */}
        <div className="border-t border-(--color-border-subtle) px-5 py-4">
          <ButtonLink
            to={detailPath}
            variant="secondary"
            size="sm"
            className="w-full"
          >
            View event details
          </ButtonLink>
        </div>
      </Card>
    </li>
  )
}

// ---------------------------------------------------------------------------
// Loading / error / empty / populated states
// ---------------------------------------------------------------------------

function LoadingState() {
  return (
    <Card>
      <div className="flex items-center gap-3 text-(--color-text-muted)">
        <Spinner label="Loading public events" />
        <p role="status">Loading events…</p>
      </div>
    </Card>
  )
}

function ErrorState({ message, onRetry }) {
  return (
    <Alert role="alert" variant="danger" title="Unable to load events">
      <p className="mt-1">
        {message ?? 'Something went wrong while loading published events.'}
      </p>
      <Button
        variant="secondary"
        size="sm"
        className="mt-3"
        onClick={onRetry}
      >
        Try again
      </Button>
    </Alert>
  )
}

function EmptyState() {
  return (
    <Card>
      <h2 className="text-xl">No published events right now</h2>
      <p className="mt-2 max-w-2xl text-sm text-(--color-text-muted)">
        Events appear here once organizers publish them. Check back later for
        upcoming experiences.
      </p>
      <ButtonLink to="/" variant="secondary" size="sm" className="mt-5 inline-flex">
        Back to home
      </ButtonLink>
    </Card>
  )
}

function EventGrid({ events }) {
  return (
    /*
     * WF-01 responsive grid:
     *   1 col  — default (mobile)
     *   2 cols — md  ≥768 px
     *   3 cols — xl  ≥1280 px
     */
    <ul
      className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3"
      aria-label="Published events"
    >
      {events.map((event) => (
        <PublicEventCard key={event.eventId} event={event} />
      ))}
    </ul>
  )
}

function PublicEventListContent() {
  const { status, events, error, reload } = usePublicEvents()

  if (status === 'loading') return <LoadingState />
  if (status === 'error') return <ErrorState message={error?.message} onRetry={reload} />
  if (events.length === 0) return <EmptyState />
  return <EventGrid events={events} />
}

// ---------------------------------------------------------------------------
// Page
// ---------------------------------------------------------------------------

export function PublicEventListPage() {
  return (
    <PublicLayout>
      {/* Page hero — WF-01 "Discover Events Near You" */}
      <div className="mx-auto max-w-6xl">
        <header className="mb-8">
          <p className="mb-2 text-xs font-semibold uppercase tracking-[0.2em] text-(--color-brand-lime)">
            Public events
          </p>
          <h1 className="mb-3 font-display font-black uppercase text-display-md text-(--color-white)">
            Discover events
          </h1>
          <p className="max-w-2xl text-base text-(--color-text-muted)">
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
