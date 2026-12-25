import { Link } from 'react-router'
import { Badge, Button, ButtonLink, Card, Spinner } from '../../components/index.js'
import { useWorkspace } from '../app-shell/useWorkspace.js'
import { formatEventDateRange } from '../events/eventPresentation.js'
import { formatOrderDateTime } from '../orders/orderPresentation.js'
import { MockTicketNotice } from './components/MockTicketNotice.jsx'
import {
  getTicketStatusBadgeVariant,
  getTicketStatusLabel,
} from './ticketPresentation.js'
import { useMyTickets } from './useMyTickets.js'

function TicketWalletItem({ ticket }) {
  return (
    <li>
      <Link
        to={`/app/tickets/${ticket.ticketId}`}
        className="block rounded-(--radius-lg)"
      >
        <Card className="h-full">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="text-xs font-semibold uppercase tracking-wide text-(--color-text-muted)">
                Event ticket
              </p>
              <h2 className="mt-1 text-xl">{ticket.eventTitle}</h2>
            </div>
            <Badge variant={getTicketStatusBadgeVariant(ticket.status)}>
              {getTicketStatusLabel(ticket.status)}
            </Badge>
          </div>

          <dl className="mt-4 grid gap-3 border-t border-(--color-border-subtle) pt-4 text-sm sm:grid-cols-2">
            <div>
              <dt className="text-(--color-text-muted)">When</dt>
              <dd className="mt-0.5">{formatEventDateRange(ticket)}</dd>
            </div>
            <div>
              <dt className="text-(--color-text-muted)">Where</dt>
              <dd className="mt-0.5">
                {ticket.venueName} · {ticket.venueAddress}
              </dd>
            </div>
            <div>
              <dt className="text-(--color-text-muted)">Ticket category</dt>
              <dd className="mt-0.5">{ticket.tierName}</dd>
            </div>
            <div>
              <dt className="text-(--color-text-muted)">Issued</dt>
              <dd className="mt-0.5">
                <time dateTime={ticket.issuedAt}>
                  {formatOrderDateTime(ticket.issuedAt)}
                </time>
              </dd>
            </div>
          </dl>
        </Card>
      </Link>
    </li>
  )
}

function TicketWalletContent({ userId }) {
  const { status, tickets, error, reload } = useMyTickets({ userId })

  if (status === 'loading') {
    return (
      <Card>
        <div className="flex items-center gap-3 text-(--color-text-muted)">
          <Spinner label="Loading your tickets" />
          <p role="status">Loading your tickets…</p>
        </div>
      </Card>
    )
  }

  if (status === 'error') {
    return (
      <Card role="alert">
        <h2 className="mb-2 text-xl">Unable to load your tickets</h2>
        <p className="mb-4 text-(--color-text-muted)">
          {error?.message ?? 'Something went wrong while loading your ticket wallet.'}
        </p>
        <Button variant="secondary" onClick={reload}>
          Try again
        </Button>
      </Card>
    )
  }

  if (tickets.length === 0) {
    return (
      <Card>
        <h2 className="mb-2 text-xl">No tickets yet</h2>
        <p className="mb-5 max-w-2xl text-(--color-text-muted)">
          Issued tickets will appear in your wallet after successful payment
          verification. No tickets are currently assigned to your account.
        </p>
        <ButtonLink to="/events">Discover events</ButtonLink>
      </Card>
    )
  }

  return (
    <section aria-labelledby="ticket-wallet-heading">
      <h2 id="ticket-wallet-heading" className="sr-only">
        Your tickets
      </h2>
      <ul className="grid gap-4 md:grid-cols-2">
        {tickets.map((ticket) => (
          <TicketWalletItem key={ticket.ticketId} ticket={ticket} />
        ))}
      </ul>
    </section>
  )
}

export function TicketWalletPage() {
  const { user } = useWorkspace()

  return (
    <div className="mx-auto max-w-6xl">
      <header className="mb-6">
        <p className="mb-2 text-xs font-semibold uppercase tracking-[0.2em] text-(--color-brand-lime)">
          Personal access
        </p>
        <h1 className="mb-3 text-4xl">Ticket wallet</h1>
        <p className="max-w-3xl text-(--color-text-muted)">
          View tickets issued to your account and open a ticket to see its
          server-provided entry credential.
        </p>
      </header>

      <MockTicketNotice />

      <TicketWalletContent key={user.userId} userId={user.userId} />
    </div>
  )
}
