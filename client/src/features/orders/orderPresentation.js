export const ORDER_STATUS = Object.freeze({
  PENDING: 'pending',
  PAID: 'paid',
  EXPIRED: 'expired',
  FAILED: 'failed',
  REFUNDED: 'refunded',
  PARTIALLY_REFUNDED: 'partially_refunded',
})

export const TICKET_STATUS = Object.freeze({
  ISSUED: 'issued',
  SCANNED: 'scanned',
  VOID: 'void',
  REFUNDED: 'refunded',
})

const ORDER_STATUS_LABELS = Object.freeze({
  [ORDER_STATUS.PENDING]: 'Payment pending',
  [ORDER_STATUS.PAID]: 'Paid',
  [ORDER_STATUS.EXPIRED]: 'Expired',
  [ORDER_STATUS.FAILED]: 'Failed',
  [ORDER_STATUS.REFUNDED]: 'Refunded',
  [ORDER_STATUS.PARTIALLY_REFUNDED]: 'Partially refunded',
})

const ORDER_STATUS_BADGE_VARIANTS = Object.freeze({
  [ORDER_STATUS.PENDING]: 'warning',
  [ORDER_STATUS.PAID]: 'success',
  [ORDER_STATUS.EXPIRED]: 'default',
  [ORDER_STATUS.FAILED]: 'danger',
  [ORDER_STATUS.REFUNDED]: 'cobalt',
  [ORDER_STATUS.PARTIALLY_REFUNDED]: 'warning',
})

const TICKET_STATUS_LABELS = Object.freeze({
  [TICKET_STATUS.ISSUED]: 'Issued',
  [TICKET_STATUS.SCANNED]: 'Checked in',
  [TICKET_STATUS.VOID]: 'Void',
  [TICKET_STATUS.REFUNDED]: 'Refunded',
})

const TICKET_STATUS_BADGE_VARIANTS = Object.freeze({
  [TICKET_STATUS.ISSUED]: 'lime',
  [TICKET_STATUS.SCANNED]: 'cobalt',
  [TICKET_STATUS.VOID]: 'default',
  [TICKET_STATUS.REFUNDED]: 'danger',
})

const BUYER_TYPE_LABELS = Object.freeze({
  registered: 'Registered buyer',
  guest: 'Guest checkout',
})

const DATE_TIME_FORMATTER = new Intl.DateTimeFormat(undefined, {
  dateStyle: 'medium',
  timeStyle: 'short',
})

export function getOrderStatusLabel(status) {
  return ORDER_STATUS_LABELS[status] ?? status
}

export function getOrderStatusBadgeVariant(status) {
  return ORDER_STATUS_BADGE_VARIANTS[status] ?? 'default'
}

export function getTicketStatusLabel(status) {
  return TICKET_STATUS_LABELS[status] ?? status
}

export function getTicketStatusBadgeVariant(status) {
  return TICKET_STATUS_BADGE_VARIANTS[status] ?? 'default'
}

export function getBuyerTypeLabel(buyerType) {
  return BUYER_TYPE_LABELS[buyerType] ?? 'Buyer type unavailable'
}

export function formatOrderDateTime(value) {
  const timestamp = Date.parse(value)
  if (Number.isNaN(timestamp)) {
    return 'Date unavailable'
  }
  return DATE_TIME_FORMATTER.format(new Date(timestamp))
}

export function getOrderTotalQuantity(order) {
  return (order.items ?? []).reduce(
    (quantity, item) => quantity + item.quantity,
    0,
  )
}

export function getOrderOverviewSummary(orders, tickets) {
  const issuedTickets = tickets.filter(
    (ticket) =>
      ticket.status === TICKET_STATUS.ISSUED ||
      ticket.status === TICKET_STATUS.SCANNED,
  ).length
  const checkedInTickets = tickets.filter(
    (ticket) => ticket.status === TICKET_STATUS.SCANNED,
  ).length
  const refundedTickets = tickets.filter(
    (ticket) => ticket.status === TICKET_STATUS.REFUNDED,
  ).length

  return {
    totalOrders: orders.length,
    paidOrders: orders.filter((order) => order.status === ORDER_STATUS.PAID)
      .length,
    issuedTickets,
    checkedInTickets,
    refundedTickets,
  }
}
