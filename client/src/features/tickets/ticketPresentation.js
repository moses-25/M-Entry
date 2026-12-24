import { TICKET_STATUS } from './mockTickets.js'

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

export function getTicketStatusLabel(status) {
  return TICKET_STATUS_LABELS[status] ?? status
}

export function getTicketStatusBadgeVariant(status) {
  return TICKET_STATUS_BADGE_VARIANTS[status] ?? 'default'
}

export function hasServerCredential(ticket) {
  return typeof ticket?.qrPayload === 'string' && ticket.qrPayload.length > 0
}
