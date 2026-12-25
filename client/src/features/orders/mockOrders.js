import {
  OrganizationServiceError,
  getMyOrganization,
} from '../organizations/mockOrganizations.js'
import { listOrganizationEvents } from '../events/mockEvents.js'
import { ORDER_STATUS, TICKET_STATUS } from './orderPresentation.js'

const DEFAULT_DELAY_MS = 250

const INITIAL_ORDERS = [
  {
    orderId: 'ord-rooftop-1038',
    organizationId: 'org-nairobi-live',
    eventId: 'evt-rooftop-sessions',
    buyerUserId: 'usr-attendee-rooftop-1038',
    status: ORDER_STATUS.PARTIALLY_REFUNDED,
    currency: 'KES',
    items: [
      {
        tierId: 'tier-rooftop-general',
        tierName: 'General Admission',
        quantity: 2,
        unitPriceMinor: 200000,
        unitFeeMinor: 0,
      },
    ],
    createdAt: '2026-12-20T11:30:00.000Z',
  },
  {
    orderId: 'ord-rooftop-1042',
    organizationId: 'org-nairobi-live',
    eventId: 'evt-rooftop-sessions',
    buyerUserId: 'usr-attendee-rooftop-1042',
    status: ORDER_STATUS.PAID,
    currency: 'KES',
    items: [
      {
        tierId: 'tier-rooftop-general',
        tierName: 'General Admission',
        quantity: 2,
        unitPriceMinor: 200000,
        unitFeeMinor: 0,
      },
    ],
    createdAt: '2026-12-21T09:15:00.000Z',
  },
  {
    orderId: 'ord-rooftop-1043',
    organizationId: 'org-nairobi-live',
    eventId: 'evt-rooftop-sessions',
    buyerUserId: null,
    status: ORDER_STATUS.PENDING,
    currency: 'KES',
    items: [
      {
        tierId: 'tier-rooftop-general',
        tierName: 'General Admission',
        quantity: 1,
        unitPriceMinor: 200000,
        unitFeeMinor: 0,
      },
    ],
    createdAt: '2026-12-21T12:05:00.000Z',
  },
  {
    orderId: 'ord-rooftop-1044',
    organizationId: 'org-nairobi-live',
    eventId: 'evt-rooftop-sessions',
    buyerUserId: 'usr-attendee-rooftop-1044',
    status: ORDER_STATUS.FAILED,
    currency: 'KES',
    items: [
      {
        tierId: 'tier-rooftop-general',
        tierName: 'General Admission',
        quantity: 2,
        unitPriceMinor: 200000,
        unitFeeMinor: 0,
      },
    ],
    createdAt: '2026-12-22T14:40:00.000Z',
  },
  {
    orderId: 'ord-rooftop-1045',
    organizationId: 'org-nairobi-live',
    eventId: 'evt-rooftop-sessions',
    buyerUserId: null,
    status: ORDER_STATUS.PAID,
    currency: 'KES',
    items: [
      {
        tierId: 'tier-rooftop-table',
        tierName: 'Table for Four',
        quantity: 1,
        unitPriceMinor: 1200000,
        unitFeeMinor: 0,
      },
    ],
    createdAt: '2026-12-23T08:20:00.000Z',
  },
  {
    orderId: 'ord-rooftop-1046',
    organizationId: 'org-nairobi-live',
    eventId: 'evt-rooftop-sessions',
    buyerUserId: null,
    status: ORDER_STATUS.EXPIRED,
    currency: 'KES',
    items: [
      {
        tierId: 'tier-rooftop-general',
        tierName: 'General Admission',
        quantity: 1,
        unitPriceMinor: 200000,
        unitFeeMinor: 0,
      },
    ],
    createdAt: '2026-12-23T10:00:00.000Z',
  },
]

const INITIAL_TICKETS = [
  {
    ticketId: 'tkt-rooftop-9101',
    orderId: 'ord-rooftop-1038',
    organizationId: 'org-nairobi-live',
    eventId: 'evt-rooftop-sessions',
    tierId: 'tier-rooftop-general',
    status: TICKET_STATUS.ISSUED,
  },
  {
    ticketId: 'tkt-rooftop-9102',
    orderId: 'ord-rooftop-1038',
    organizationId: 'org-nairobi-live',
    eventId: 'evt-rooftop-sessions',
    tierId: 'tier-rooftop-general',
    status: TICKET_STATUS.REFUNDED,
  },
  {
    ticketId: 'tkt-rooftop-9103',
    orderId: 'ord-rooftop-1042',
    organizationId: 'org-nairobi-live',
    eventId: 'evt-rooftop-sessions',
    tierId: 'tier-rooftop-general',
    status: TICKET_STATUS.ISSUED,
  },
  {
    ticketId: 'tkt-rooftop-9104',
    orderId: 'ord-rooftop-1042',
    organizationId: 'org-nairobi-live',
    eventId: 'evt-rooftop-sessions',
    tierId: 'tier-rooftop-general',
    status: TICKET_STATUS.ISSUED,
  },
  {
    ticketId: 'tkt-rooftop-9105',
    orderId: 'ord-rooftop-1045',
    organizationId: 'org-nairobi-live',
    eventId: 'evt-rooftop-sessions',
    tierId: 'tier-rooftop-table',
    status: TICKET_STATUS.ISSUED,
  },
]

let orders = []
let tickets = []

function resetState() {
  orders = INITIAL_ORDERS.map((order) => ({
    ...order,
    items: order.items.map((item) => ({ ...item })),
  }))
  tickets = INITIAL_TICKETS.map((ticket) => ({ ...ticket }))
}

resetState()

export function resetMockOrders() {
  resetState()
}

export class OrderServiceError extends Error {
  constructor(message, options = {}) {
    super(message)
    this.name = 'OrderServiceError'
    this.code = options.code ?? 'order_error'
    this.status = options.status ?? null
  }
}

function wait(delayMs) {
  return new Promise((resolve) => {
    setTimeout(resolve, delayMs)
  })
}

async function requireOrganizationAccess(userId, organizationId) {
  try {
    return await getMyOrganization(userId, organizationId, { delayMs: 0 })
  } catch (error) {
    if (error instanceof OrganizationServiceError) {
      throw new OrderServiceError(error.message, {
        code: error.code,
        status: error.status,
      })
    }
    throw error
  }
}

function calculateOrderTotalMinor(order) {
  return order.items.reduce(
    (total, item) =>
      total +
      (item.unitPriceMinor + item.unitFeeMinor) * item.quantity,
    0,
  )
}

function getBuyerType(order) {
  return order.buyerUserId ? 'registered' : 'guest'
}

function toOrderView(order, event) {
  return {
    orderId: order.orderId,
    eventId: order.eventId,
    eventTitle: event.title,
    buyerType: getBuyerType(order),
    status: order.status,
    currency: order.currency,
    items: order.items.map((item) => ({
      tierId: item.tierId,
      tierName: item.tierName,
      quantity: item.quantity,
      unitPriceMinor: item.unitPriceMinor,
      unitFeeMinor: item.unitFeeMinor,
    })),
    totalMinor: calculateOrderTotalMinor(order),
    createdAt: order.createdAt,
  }
}

function toTicketView(ticket, order, event) {
  const item = order.items.find((candidate) => candidate.tierId === ticket.tierId)

  return {
    ticketId: ticket.ticketId,
    orderId: ticket.orderId,
    eventId: ticket.eventId,
    eventTitle: event.title,
    tierId: ticket.tierId,
    tierName: item?.tierName ?? 'Ticket category unavailable',
    buyerType: getBuyerType(order),
    status: ticket.status,
  }
}

export async function getOrganizationOrdersOverview(
  userId,
  organizationId,
  options = {},
) {
  const delayMs = options.delayMs ?? DEFAULT_DELAY_MS
  await wait(delayMs)
  await requireOrganizationAccess(userId, organizationId)
  const events = await listOrganizationEvents(userId, organizationId, {
    delayMs: 0,
  })
  const eventsById = new Map(events.map((event) => [event.eventId, event]))
  const scopedOrders = orders
    .filter(
      (order) =>
        order.organizationId === organizationId &&
        eventsById.has(order.eventId),
    )
    .sort((first, second) => second.createdAt.localeCompare(first.createdAt))
  const ordersById = new Map(
    scopedOrders.map((order) => [order.orderId, order]),
  )

  return {
    orders: scopedOrders.map((order) =>
      toOrderView(order, eventsById.get(order.eventId)),
    ),
    tickets: tickets
      .filter(
        (ticket) =>
          ticket.organizationId === organizationId &&
          ordersById.has(ticket.orderId) &&
          eventsById.has(ticket.eventId),
      )
      .map((ticket) =>
        toTicketView(
          ticket,
          ordersById.get(ticket.orderId),
          eventsById.get(ticket.eventId),
        ),
      ),
  }
}
