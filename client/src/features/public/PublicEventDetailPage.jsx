/**
 * PublicEventDetailPage — WF-02 Event Details
 *
 * Shows full detail for a single published public event.
 * Layout: article (title + info + description) | aside (ticket CTA panel).
 *
 * Data constraints:
 *   Only published events are reachable via getPublicEvent.
 *   The public view contains: eventId, title, description, venueName,
 *   venueAddress, startsAt, endsAt — no images, prices, categories,
 *   organizer info or booking controls are invented.
 *
 * CTA panel:
 *   "Choose tickets" → /events/:eventId/checkout  (existing route)
 *   "Sign in"        → /login                     (existing route)
 *   These destinations are preserved exactly as approved.
 *
 * Responsive layout:
 *   mobile/tablet  — article stacked above CTA panel (single column)
 *   desktop ≥1024  — article | CTA panel side-by-side (lg:grid)
 */
import { Link, useParams } from 'react-router'
import {
  Alert,
  Button,
  ButtonLink,
  Card,
  Spinner,
} from '../../components/index.js'
import { formatEventDateTime } from '../events/eventPresentation.js'
import { MockPublicEventNotice } from './components/MockPublicEventNotice.jsx'
import { PublicLayout } from './PublicLayout.jsx'
import { usePublicEvent } from './usePublicEvent.js'

// ---------------------------------------------------------------------------
// Loading state
// ---------------------------------------------------------------------------

function LoadingState() {
  return (
    <Card>
      <div className="flex items-center gap-3 text-(--color-text-muted)">
        <Spinner label="Loading event details" />
        <p role="status">Loading event details…</p>
      </div>
    </Card>
  )
}

// ---------------------------------------------------------------------------
// Error / unavailable states
// ---------------------------------------------------------------------------

function UnavailableState({ message }) {
  return (
    <Card>
      <h1 className="text-2xl">Event not available</h1>
      <p className="mt-2 text-sm text-(--color-text-muted)">
        {message ??
          'This event is not available publicly. It may be unpublished, cancelled, or removed.'}
      </p>
      <ButtonLink to="/events" variant="secondary" size="sm" className="mt-5 inline-flex">
        Back to all events
      </ButtonLink>
    </Card>
  )
}

function RetryableErrorState({ message, onRetry }) {
  return (
    <>
      <h1 className="mb-4 text-2xl text-(--color-white)">Unable to load this event</h1>
      <Alert role="alert" variant="danger">
        <p>
          {message ?? 'Something went wrong while loading this event.'}
        </p>
        <div className="mt-3 flex flex-wrap gap-2">
          <Button variant="secondary" size="sm" onClick={onRetry}>
            Try again
          </Button>
          <ButtonLink to="/events" variant="ghost" size="sm">
            Back to all events
          </ButtonLink>
        </div>
      </Alert>
    </>
  )
}

// ---------------------------------------------------------------------------
// Ticket CTA panel (WF-02 right column "Booking Summary" adapted)
// ---------------------------------------------------------------------------

function TicketPanel({ event }) {
  return (
    <Card as="aside" aria-labelledby="ticket-panel-heading">
      <h2
        id="ticket-panel-heading"
        className="font-display text-xl font-black uppercase text-(--color-white)"
      >
        Get tickets
      </h2>

      <p className="mt-2 text-sm text-(--color-text-muted)">
        Choose tickets and proceed to checkout. Ticket selection and payment
        use in-memory demo state. Real payment processing and ticket issuance
        require backend payment endpoints and provider callbacks that are not
        yet operational.
      </p>

      {/* Primary CTA */}
      <div className="mt-5 flex flex-col gap-2">
        <ButtonLink to={`/events/${event.eventId}/checkout`} className="w-full justify-center">
          Choose tickets
        </ButtonLink>
        <ButtonLink to="/login" variant="secondary" className="w-full justify-center">
          Sign in
        </ButtonLink>
      </div>

      <p className="mt-4 border-t border-(--color-border-subtle) pt-4 text-xs text-(--color-text-muted)">
        Ticket selection uses temporary in-memory demo data. Backend payment
        endpoints and provider callbacks are required before production use.
      </p>
    </Card>
  )
}

// ---------------------------------------------------------------------------
// Populated detail view
// ---------------------------------------------------------------------------

function EventDetailView({ event }) {
  return (
    /*
     * WF-02 desktop layout: article (left, wider) | aside (right, fixed)
     * On mobile/tablet the aside stacks below the article.
     */
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_22rem] lg:items-start">

      {/* ── Article — event information ── */}
      <article aria-labelledby="event-title">
        {/* Title */}
        <h1
          id="event-title"
          className="font-display font-black uppercase leading-tight text-display-md text-(--color-white)"
        >
          {event.title}
        </h1>

        {/* Key information — WF-02 "Event Information" section */}
        <section
          aria-label="Event information"
          className="mt-6 border-t border-(--color-border-subtle) pt-5"
        >
          <dl className="grid gap-4 sm:grid-cols-2">
            <div>
              <dt className="text-xs font-semibold uppercase tracking-wide text-(--color-text-muted)">
                Date &amp; time
              </dt>
              <dd className="mt-1 text-sm text-(--color-text-primary)">
                <time dateTime={event.startsAt}>
                  {formatEventDateTime(event.startsAt)}
                </time>
                <span aria-hidden="true"> – </span>
                <span className="sr-only">to </span>
                <time dateTime={event.endsAt}>
                  {formatEventDateTime(event.endsAt)}
                </time>
              </dd>
            </div>

            <div>
              <dt className="text-xs font-semibold uppercase tracking-wide text-(--color-text-muted)">
                Venue
              </dt>
              <dd className="mt-1 text-sm">
                <span className="text-(--color-text-primary)">{event.venueName}</span>
                {event.venueAddress && (
                  <span className="mt-0.5 block text-(--color-text-muted)">
                    {event.venueAddress}
                  </span>
                )}
              </dd>
            </div>
          </dl>
        </section>

        {/* Description — WF-02 "Description" section */}
        <section
          aria-label="About this event"
          className="mt-6 border-t border-(--color-border-subtle) pt-5"
        >
          <h2 className="mb-2 text-lg font-semibold text-(--color-white)">
            About this event
          </h2>
          <p className="whitespace-pre-line text-sm text-(--color-text-muted)">
            {event.description || 'No description has been provided for this event.'}
          </p>
        </section>
      </article>

      {/* ── Ticket CTA panel ── */}
      <TicketPanel event={event} />
    </div>
  )
}

// ---------------------------------------------------------------------------
// Content switcher — routes between loading / error / ready states
// ---------------------------------------------------------------------------

function PublicEventDetailContent({ eventId }) {
  const { status, event, error, reload } = usePublicEvent({ eventId })

  if (status === 'loading') return <LoadingState />

  if (status === 'error') {
    const isNotFound = error?.status === 404
    return isNotFound
      ? <UnavailableState message={error?.message} />
      : <RetryableErrorState message={error?.message} onRetry={reload} />
  }

  return <EventDetailView event={event} />
}

// ---------------------------------------------------------------------------
// Page
// ---------------------------------------------------------------------------

export function PublicEventDetailPage() {
  const { eventId } = useParams()

  return (
    <PublicLayout>
      <div className="mx-auto max-w-5xl">
        {/* Back link */}
        <Link
          to="/events"
          className="mb-6 inline-flex items-center gap-1.5 text-sm font-medium text-(--color-brand-lime) underline-offset-4 hover:underline"
        >
          <svg
            className="h-4 w-4"
            viewBox="0 0 16 16"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M10 3 5 8l5 5" />
          </svg>
          Back to all events
        </Link>

        <MockPublicEventNotice />

        <PublicEventDetailContent key={eventId} eventId={eventId} />
      </div>
    </PublicLayout>
  )
}
