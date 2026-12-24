import { Link } from 'react-router'
import {
  Badge,
  Button,
  ButtonLink,
  Card,
  Spinner,
} from '../../components/index.js'
import { useWorkspace } from '../app-shell/useWorkspace.js'
import { formatMoneyMinor } from '../events/ticketTierPresentation.js'
import { MockOrderNotice } from './components/MockOrderNotice.jsx'
import {
  formatOrderDateTime,
  getBuyerTypeLabel,
  getOrderOverviewSummary,
  getOrderStatusBadgeVariant,
  getOrderStatusLabel,
  getOrderTotalQuantity,
  getTicketStatusBadgeVariant,
  getTicketStatusLabel,
} from './orderPresentation.js'
import { useOrganizationOrders } from './useOrganizationOrders.js'

function OverviewSummary({ summary }) {
  const items = [
    { label: 'Total orders', value: summary.totalOrders },
    { label: 'Paid orders', value: summary.paidOrders },
    { label: 'Tickets issued', value: summary.issuedTickets },
    { label: 'Checked in', value: summary.checkedInTickets },
    { label: 'Refunded tickets', value: summary.refundedTickets },
  ]

  return (
    <dl className="mb-6 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
      {items.map((item) => (
        <Card key={item.label} className="p-4">
          <dt className="text-xs font-semibold uppercase tracking-wide text-(--color-text-muted)">
            {item.label}
          </dt>
          <dd className="mt-2 text-3xl font-semibold text-(--color-text-primary)">
            {item.value}
          </dd>
        </Card>
      ))}
    </dl>
  )
}

function OrderCard({ order }) {
  const totalQuantity = getOrderTotalQuantity(order)

  return (
    <li>
      <Card>
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0">
            <p className="text-xs font-semibold uppercase tracking-wide text-(--color-text-muted)">
              Order reference
            </p>
            <h3 className="mt-1 break-all text-lg">{order.orderId}</h3>
            <p className="mt-2 text-sm text-(--color-text-muted)">
              <time dateTime={order.createdAt}>
                {formatOrderDateTime(order.createdAt)}
              </time>
              {' · '}
              {getBuyerTypeLabel(order.buyerType)}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 sm:flex-col sm:items-end">
            <Badge variant={getOrderStatusBadgeVariant(order.status)}>
              {getOrderStatusLabel(order.status)}
            </Badge>
            <p className="text-2xl font-semibold text-(--color-brand-lime)">
              {formatMoneyMinor(order.totalMinor, order.currency)}
            </p>
          </div>
        </div>

        <div className="mt-4 border-t border-(--color-border-subtle) pt-4">
          <p className="text-sm text-(--color-text-muted)">
            Event:{' '}
            <Link
              to={`/app/events/${order.eventId}`}
              className="font-medium text-(--color-text-primary) underline-offset-4 hover:text-(--color-brand-lime) hover:underline"
            >
              {order.eventTitle}
            </Link>
          </p>
          <ul className="mt-3 grid gap-2">
            {order.items.map((item) => (
              <li
                key={item.tierId}
                className="flex flex-wrap items-baseline justify-between gap-2 text-sm"
              >
                <span>
                  {item.quantity} × {item.tierName}
                </span>
                <span className="text-(--color-text-muted)">
                  {formatMoneyMinor(
                    (item.unitPriceMinor + item.unitFeeMinor) * item.quantity,
                    order.currency,
                  )}
                </span>
              </li>
            ))}
          </ul>
          <p className="mt-3 text-sm text-(--color-text-muted)">
            {totalQuantity} {totalQuantity === 1 ? 'ticket unit' : 'ticket units'} requested
          </p>
        </div>
      </Card>
    </li>
  )
}

function TicketCard({ ticket }) {
  return (
    <li>
      <Card className="p-4">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="min-w-0">
            <p className="text-xs font-semibold uppercase tracking-wide text-(--color-text-muted)">
              Ticket reference
            </p>
            <h3 className="mt-1 break-all text-base">{ticket.ticketId}</h3>
          </div>
          <Badge variant={getTicketStatusBadgeVariant(ticket.status)}>
            {getTicketStatusLabel(ticket.status)}
          </Badge>
        </div>

        <dl className="mt-4 grid gap-2 text-sm sm:grid-cols-2">
          <div>
            <dt className="text-(--color-text-muted)">Event</dt>
            <dd className="mt-0.5">{ticket.eventTitle}</dd>
          </div>
          <div>
            <dt className="text-(--color-text-muted)">Ticket category</dt>
            <dd className="mt-0.5">{ticket.tierName}</dd>
          </div>
          <div>
            <dt className="text-(--color-text-muted)">Holder type</dt>
            <dd className="mt-0.5">{getBuyerTypeLabel(ticket.buyerType)}</dd>
          </div>
          <div>
            <dt className="text-(--color-text-muted)">Order reference</dt>
            <dd className="mt-0.5 break-all">{ticket.orderId}</dd>
          </div>
        </dl>
      </Card>
    </li>
  )
}

function OrderOverviewContent({
  userId,
  organizationId,
  organizationName,
}) {
  const { status, orders, tickets, error, reload } = useOrganizationOrders({
    userId,
    organizationId,
  })

  if (status === 'loading') {
    return (
      <Card>
        <div className="flex items-center gap-3 text-(--color-text-muted)">
          <Spinner label="Loading orders and attendees" />
          <p role="status">Loading orders and attendees…</p>
        </div>
      </Card>
    )
  }

  if (status === 'error') {
    return (
      <Card role="alert">
        <h2 className="mb-2 text-xl">Unable to load orders and attendees</h2>
        <p className="mb-4 text-(--color-text-muted)">
          {error?.message ??
            `Something went wrong while loading order information for ${organizationName}.`}
        </p>
        <Button variant="secondary" onClick={reload}>
          Try again
        </Button>
      </Card>
    )
  }

  if (orders.length === 0 && tickets.length === 0) {
    return (
      <Card>
        <h2 className="mb-2 text-xl">No organizer orders yet</h2>
        <p className="mb-5 max-w-2xl text-(--color-text-muted)">
          Orders and issued tickets for {organizationName} will appear here once
          attendees begin checkout. No order or attendee data is available for
          this organization right now.
        </p>
        <ButtonLink to="/app/events" variant="secondary">
          Back to events
        </ButtonLink>
      </Card>
    )
  }

  const summary = getOrderOverviewSummary(orders, tickets)

  return (
    <>
      <OverviewSummary summary={summary} />

      <section aria-labelledby="orders-overview-heading" className="mb-8">
        <div className="mb-4">
          <h2 id="orders-overview-heading" className="text-2xl">
            Orders
          </h2>
          <p className="mt-1 text-sm text-(--color-text-muted)">
            Purchases across events in {organizationName}. Order status is shown
            as read only.
          </p>
        </div>
        {orders.length === 0 ? (
          <Card>
            <p className="text-(--color-text-muted)">
              No orders are recorded for this organization.
            </p>
          </Card>
        ) : (
          <ul className="grid gap-4">
            {orders.map((order) => (
              <OrderCard key={order.orderId} order={order} />
            ))}
          </ul>
        )}
      </section>

      <section aria-labelledby="attendees-overview-heading">
        <div className="mb-4">
          <h2 id="attendees-overview-heading" className="text-2xl">
            Attendees and tickets
          </h2>
          <p className="mt-1 max-w-3xl text-sm text-(--color-text-muted)">
            Ticket-holder information is limited to buyer type, ticket category,
            order reference, and ticket status. Contact details, payment
            credentials, and entry codes are not shown in this overview.
          </p>
        </div>
        {tickets.length === 0 ? (
          <Card>
            <h3 className="mb-2 text-lg">No tickets issued yet</h3>
            <p className="text-(--color-text-muted)">
              Tickets appear only after an order reaches a confirmed paid state.
              Pending, failed, and expired orders do not issue tickets.
            </p>
          </Card>
        ) : (
          <ul className="grid gap-4 md:grid-cols-2">
            {tickets.map((ticket) => (
              <TicketCard key={ticket.ticketId} ticket={ticket} />
            ))}
          </ul>
        )}
      </section>
    </>
  )
}

export function OrdersPage() {
  const { user, activeOrganization } = useWorkspace()

  if (!activeOrganization) {
    return (
      <div className="mx-auto max-w-6xl">
        <Card>
          <h1 className="mb-2 text-2xl">Organization access required</h1>
          <p className="text-(--color-text-muted)">
            Select an active organization membership to review orders and
            attendees.
          </p>
        </Card>
      </div>
    )
  }

  return (
    <div className="mx-auto max-w-6xl">
      <header className="mb-6">
        <p className="mb-2 text-xs font-semibold uppercase tracking-[0.2em] text-(--color-brand-lime)">
          Organizer orders
        </p>
        <h1 className="mb-3 text-4xl">Orders and attendees</h1>
        <p className="max-w-3xl text-(--color-text-muted)">
          Review purchase and ticket status for events in your active
          organization without exposing attendee credentials or payment secrets.
        </p>
      </header>

      <MockOrderNotice />

      <OrderOverviewContent
        key={`${activeOrganization.organizationId}`}
        userId={user.userId}
        organizationId={activeOrganization.organizationId}
        organizationName={activeOrganization.organizationName}
      />
    </div>
  )
}
