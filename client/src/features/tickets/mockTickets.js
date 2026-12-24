import { getMockEventRecords } from '../events/mockEvents.js'

const DEFAULT_DELAY_MS = 250

export const TICKET_STATUS = Object.freeze({
  ISSUED: 'issued',
  SCANNED: 'scanned',
  VOID: 'void',
  REFUNDED: 'refunded',
})

const INITIAL_TICKETS = [
  {
    ticketId: 'tkt-wallet-1003',
    ownerUserId: 'mock-user-1',
    orderId: 'ord-wallet-2003',
    eventId: 'evt-rooftop-sessions',
    tierId: 'tier-rooftop-general',
    tierName: 'General Admission',
    status: TICKET_STATUS.REFUNDED,
    issuedAt: '2026-12-20T11:35:00.000Z',
    qrPayload: null,
    scanPayload:
      'm-entry-demo-ticket:tkt-wallet-1003:mock-server-issued-not-valid-9103',
  },
  {
    ticketId: 'tkt-wallet-1001',
    ownerUserId: 'mock-user-1',
    orderId: 'ord-wallet-2001',
    eventId: 'evt-rooftop-sessions',
    tierId: 'tier-rooftop-general',
    tierName: 'General Admission',
    status: TICKET_STATUS.ISSUED,
    issuedAt: '2026-12-21T09:20:00.000Z',
    qrPayload:
      'm-entry-demo-ticket:tkt-wallet-1001:mock-server-issued-not-valid-9101',
    scanPayload:
      'm-entry-demo-ticket:tkt-wallet-1001:mock-server-issued-not-valid-9101',
  },
  {
    ticketId: 'tkt-wallet-1002',
    ownerUserId: 'mock-user-1',
    orderId: 'ord-wallet-2001',
    eventId: 'evt-rooftop-sessions',
    tierId: 'tier-rooftop-general',
    tierName: 'General Admission',
    status: TICKET_STATUS.ISSUED,
    issuedAt: '2026-12-21T09:20:00.000Z',
    qrPayload:
      'm-entry-demo-ticket:tkt-wallet-1002:mock-server-issued-not-valid-9102',
    scanPayload:
      'm-entry-demo-ticket:tkt-wallet-1002:mock-server-issued-not-valid-9102',
  },
]

let tickets = []

function resetState() {
  tickets = INITIAL_TICKETS.map((ticket) => ({ ...ticket }))
}

resetState()

export function resetMockTickets() {
  resetState()
}

export function getMockTicketCredentialRecords() {
  return tickets.map((ticket) => ({
    ticketId: ticket.ticketId,
    eventId: ticket.eventId,
    tierName: ticket.tierName,
    status: ticket.status,
    scanPayload: ticket.scanPayload,
  }))
}

export function markMockTicketScanned(ticketId) {
  const ticket = tickets.find((candidate) => candidate.ticketId === ticketId)
  if (!ticket || ticket.status !== TICKET_STATUS.ISSUED) {
    return false
  }
  ticket.status = TICKET_STATUS.SCANNED
  return true
}

export class TicketServiceError extends Error {
  constructor(message, options = {}) {
    super(message)
    this.name = 'TicketServiceError'
    this.code = options.code ?? 'ticket_error'
    this.status = options.status ?? null
  }
}

function wait(delayMs) {
  return new Promise((resolve) => {
    setTimeout(resolve, delayMs)
  })
}

function requireUser(userId) {
  if (typeof userId !== 'string' || !userId) {
    throw new TicketServiceError('Sign in to view your tickets.', {
      code: 'authentication_required',
      status: 401,
    })
  }
}

function toTicketView(ticket, event, includeCredential) {
  return {
    ticketId: ticket.ticketId,
    orderId: ticket.orderId,
    eventId: ticket.eventId,
    eventTitle: event?.title ?? 'Event details unavailable',
    venueName: event?.venueName ?? 'Venue unavailable',
    venueAddress: event?.venueAddress ?? 'Venue address unavailable',
    startsAt: event?.startsAt ?? null,
    endsAt: event?.endsAt ?? null,
    tierId: ticket.tierId,
    tierName: ticket.tierName,
    status: ticket.status,
    issuedAt: ticket.issuedAt,
    ...(includeCredential ? { qrPayload: ticket.qrPayload } : {}),
  }
}

function getScopedTickets(userId, includeCredential) {
  const eventsById = new Map(
    getMockEventRecords().map((event) => [event.eventId, event]),
  )
  return tickets
    .filter((ticket) => ticket.ownerUserId === userId)
    .map((ticket) =>
      toTicketView(
        ticket,
        eventsById.get(ticket.eventId),
        includeCredential,
      ),
    )
}

export async function listMyTickets(userId, options = {}) {
  const delayMs = options.delayMs ?? DEFAULT_DELAY_MS
  await wait(delayMs)
  requireUser(userId)

  return getScopedTickets(userId, false).sort((first, second) =>
    second.issuedAt.localeCompare(first.issuedAt),
  )
}

export async function getMyTicket(userId, ticketId, options = {}) {
  const delayMs = options.delayMs ?? DEFAULT_DELAY_MS
  await wait(delayMs)
  requireUser(userId)

  const ticket = getScopedTickets(userId, true).find(
    (candidate) => candidate.ticketId === ticketId,
  )
  if (!ticket) {
    throw new TicketServiceError(
      'This ticket does not exist in your wallet or is no longer available.',
      {
        code: 'ticket_not_found',
        status: 404,
      },
    )
  }

  return ticket
}
