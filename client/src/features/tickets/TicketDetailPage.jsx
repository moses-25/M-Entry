import { QRCodeSVG } from 'qrcode.react'
import { Link, useParams } from 'react-router'
import {
  Badge,
  Button,
  ButtonLink,
  Card,
  Spinner,
} from '../../components/index.js'
import { useWorkspace } from '../app-shell/useWorkspace.js'
import { formatEventDateTime } from '../events/eventPresentation.js'
import { formatOrderDateTime } from '../orders/orderPresentation.js'
import { MockTicketNotice } from './components/MockTicketNotice.jsx'
import {
  getTicketStatusBadgeVariant,
  getTicketStatusLabel,
  hasServerCredential,
} from './ticketPresentation.js'
import { useMyTicket } from './useMyTicket.js'

function TicketCredential({ ticket }) {
  if (!hasServerCredential(ticket)) {
    return (
      <Card>
        <h2 className="text-xl">Entry credential unavailable</h2>
        <p className="mt-2 text-sm text-(--color-text-muted)">
          The ticket service did not return an entry credential for this
          ticket. Entry validity and credential availability are controlled by
          the backend.
        </p>
      </Card>
    )
  }

  return (
    <Card>
      <h2 className="text-xl">Entry credential</h2>
      <figure className="mt-4">
        <div className="inline-flex rounded-(--radius-lg) bg-(--color-qr-quiet-zone) p-6 text-(--color-brand-midnight)">
          <QRCodeSVG
            value={ticket.qrPayload}
            size={220}
            level="M"
            marginSize={0}
            bgColor="transparent"
            fgColor="currentColor"
            title={`Demo QR credential for ticket ${ticket.ticketId}`}
          />
        </div>
        <figcaption className="mt-4 rounded-(--radius-md) border border-(--color-danger) bg-(--color-danger-badge-bg) px-4 py-3 text-sm text-(--color-danger-badge-text)">
          <p className="font-semibold">Demo QR credential — not valid for entry</p>
          <p className="mt-1">
            This image renders mock server-issued ticket data. It is not a real
            M-Entry credential and must not be treated as proof of admission.
          </p>
        </figcaption>
      </figure>
    </Card>
  )
}

function TicketDetailContent({ userId, ticketId }) {
  const { status, ticket, error, reload } = useMyTicket({ userId, ticketId })

  if (status === 'loading') {
    return (
      <Card>
        <div className="flex items-center gap-3 text-(--color-text-muted)">
          <Spinner label="Loading ticket details" />
          <p role="status">Loading ticket details…</p>
        </div>
      </Card>
    )
  }

  if (status === 'error') {
    const isNotFound = error?.status === 404
    return (
      <Card role={isNotFound ? undefined : 'alert'}>
        <h2 className="mb-2 text-2xl">
          {isNotFound ? 'Ticket not found' : 'Unable to load this ticket'}
        </h2>
        <p className="mb-5 text-(--color-text-muted)">
          {isNotFound
            ? (error?.message ??
              'This ticket is not available in your wallet.')
            : (error?.message ??
              'Something went wrong while loading this ticket.')}
        </p>
        <div className="flex flex-wrap gap-2">
          {!isNotFound && (
            <Button variant="secondary" onClick={reload}>
              Try again
            </Button>
          )}
          <ButtonLink to="/app/tickets" variant="secondary">
            Back to ticket wallet
          </ButtonLink>
        </div>
      </Card>
    )
  }

  const hasEventDate = ticket.startsAt || ticket.endsAt

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,22rem)_minmax(0,1fr)] lg:items-start">
      <TicketCredential ticket={ticket} />

      <section aria-labelledby="ticket-details-heading">
        <Card>
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="mb-1 text-xs font-semibold uppercase tracking-[0.18em] text-(--color-brand-lime)">
                Ticket details
              </p>
              <h2 id="ticket-details-heading" className="text-3xl">
                {ticket.eventTitle}
              </h2>
            </div>
            <Badge variant={getTicketStatusBadgeVariant(ticket.status)}>
              {getTicketStatusLabel(ticket.status)}
            </Badge>
          </div>

          <dl className="mt-6 grid gap-4 border-t border-(--color-border-subtle) pt-5 sm:grid-cols-2">
            <div>
              <dt className="text-xs font-semibold uppercase tracking-wide text-(--color-text-muted)">
                When
              </dt>
              <dd className="mt-1">
                {hasEventDate ? (
                  <>
                    <time dateTime={ticket.startsAt ?? undefined}>
                      {formatEventDateTime(ticket.startsAt)}
                    </time>
                    <span aria-hidden="true"> – </span>
                    <span className="sr-only">to</span>
                    <time dateTime={ticket.endsAt ?? undefined}>
                      {formatEventDateTime(ticket.endsAt)}
                    </time>
                  </>
                ) : (
                  'Event date unavailable'
                )}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-semibold uppercase tracking-wide text-(--color-text-muted)">
                Where
              </dt>
              <dd className="mt-1">
                {ticket.venueName}
                <span className="mt-1 block text-sm text-(--color-text-muted)">
                  {ticket.venueAddress}
                </span>
              </dd>
            </div>
            <div>
              <dt className="text-xs font-semibold uppercase tracking-wide text-(--color-text-muted)">
                Ticket category
              </dt>
              <dd className="mt-1">{ticket.tierName}</dd>
            </div>
            <div>
              <dt className="text-xs font-semibold uppercase tracking-wide text-(--color-text-muted)">
                Issued
              </dt>
              <dd className="mt-1">
                <time dateTime={ticket.issuedAt}>
                  {formatOrderDateTime(ticket.issuedAt)}
                </time>
              </dd>
            </div>
            <div>
              <dt className="text-xs font-semibold uppercase tracking-wide text-(--color-text-muted)">
                Ticket reference
              </dt>
              <dd className="mt-1 break-all">{ticket.ticketId}</dd>
            </div>
            <div>
              <dt className="text-xs font-semibold uppercase tracking-wide text-(--color-text-muted)">
                Order reference
              </dt>
              <dd className="mt-1 break-all">{ticket.orderId}</dd>
            </div>
          </dl>

          <div className="mt-6 border-t border-(--color-border-subtle) pt-5">
            <h2 className="text-lg">Ticket status</h2>
            <p className="mt-2 text-sm text-(--color-text-muted)">
              The status above comes from the ticket service. This wallet does
              not verify signatures, determine ticket validity, or decide
              whether a ticket may enter. Final entry decisions belong to the
              backend and authorized scanners.
            </p>
            <div className="mt-4">
              <Link
                to={`/events/${ticket.eventId}`}
                className="text-sm font-medium text-(--color-brand-lime) underline-offset-4 hover:underline"
              >
                View public event page
              </Link>
            </div>
          </div>
        </Card>
      </section>
    </div>
  )
}

export function TicketDetailPage() {
  const { ticketId } = useParams()
  const { user } = useWorkspace()

  return (
    <div className="mx-auto max-w-6xl">
      <Link
        to="/app/tickets"
        className="mb-5 inline-block text-sm font-medium text-(--color-brand-lime) underline-offset-4 hover:underline"
      >
        Back to ticket wallet
      </Link>

      <header className="mb-6">
        <p className="mb-2 text-xs font-semibold uppercase tracking-[0.2em] text-(--color-brand-lime)">
          Personal access
        </p>
        <h1 className="text-4xl">Ticket details</h1>
      </header>

      <MockTicketNotice />

      <TicketDetailContent
        key={`${user.userId}:${ticketId}`}
        userId={user.userId}
        ticketId={ticketId}
      />
    </div>
  )
}
