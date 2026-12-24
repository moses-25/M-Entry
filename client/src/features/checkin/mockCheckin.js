import {
  EVENT_STATUS,
  getMockEventRecords,
} from '../events/mockEvents.js'
import {
  getMockTicketCredentialRecords,
  markMockTicketScanned,
} from '../tickets/mockTickets.js'

const DEFAULT_DELAY_MS = 250
const DEMO_CREDENTIAL_PREFIX = 'm-entry-demo-ticket:'

export const SCAN_RESULT = Object.freeze({
  VALID: 'valid',
  DUPLICATE: 'duplicate',
  INVALID_SIGNATURE: 'invalid_signature',
  UNKNOWN_TICKET: 'unknown_ticket',
  WRONG_EVENT: 'wrong_event',
  VOID_TICKET: 'void_ticket',
})

const INITIAL_ASSIGNMENTS = [
  {
    eventId: 'evt-rooftop-sessions',
    userId: 'mock-user-4',
    staffRole: 'usher',
    assignedAt: '2026-12-15T08:00:00.000Z',
  },
]

const OTHER_EVENT_CREDENTIALS = [
  {
    ticketId: 'tkt-lamu-legacy-9201',
    eventId: 'evt-lamu-heritage-concert',
    tierName: 'General Admission',
    status: 'issued',
    scanPayload:
      'm-entry-demo-ticket:tkt-lamu-legacy-9201:mock-server-issued-not-valid-9201',
  },
]

let assignments = []
let scans = []
let nextScanNumber = 3001

function resetState() {
  assignments = INITIAL_ASSIGNMENTS.map((assignment) => ({ ...assignment }))
  scans = []
  nextScanNumber = 3001
}

resetState()

export function resetMockCheckIn() {
  resetState()
}

export class CheckInServiceError extends Error {
  constructor(message, options = {}) {
    super(message)
    this.name = 'CheckInServiceError'
    this.code = options.code ?? 'checkin_error'
    this.status = options.status ?? null
    this.fieldErrors = options.fieldErrors ?? {}
  }
}

function wait(delayMs) {
  return new Promise((resolve) => {
    setTimeout(resolve, delayMs)
  })
}

function requireUser(userId) {
  if (typeof userId !== 'string' || !userId) {
    throw new CheckInServiceError('Sign in to access check-in tasks.', {
      code: 'authentication_required',
      status: 401,
    })
  }
}

function toCheckInEventView(event) {
  return {
    eventId: event.eventId,
    title: event.title,
    venueName: event.venueName,
    venueAddress: event.venueAddress,
    startsAt: event.startsAt,
    endsAt: event.endsAt,
    eventStatus: event.status,
    checkInAvailable: event.status === EVENT_STATUS.PUBLISHED,
  }
}

function getAssignment(userId, eventId) {
  return assignments.find(
    (assignment) =>
      assignment.userId === userId &&
      assignment.eventId === eventId &&
      assignment.staffRole === 'usher',
  )
}

function getAssignedEvent(userId, eventId) {
  const assignment = getAssignment(userId, eventId)
  if (!assignment) {
    throw new CheckInServiceError(
      'You are not assigned to check in this event.',
      {
        code: 'checkin_access_denied',
        status: 403,
      },
    )
  }

  const event = getMockEventRecords().find(
    (candidate) => candidate.eventId === eventId,
  )
  if (!event) {
    throw new CheckInServiceError('This assigned event is unavailable.', {
      code: 'event_not_found',
      status: 404,
    })
  }

  return event
}

function getScanMessage(result) {
  switch (result) {
    case SCAN_RESULT.VALID:
      return 'Ticket accepted for check-in.'
    case SCAN_RESULT.DUPLICATE:
      return 'This ticket has already been checked in.'
    case SCAN_RESULT.INVALID_SIGNATURE:
      return 'The ticket credential could not be verified.'
    case SCAN_RESULT.WRONG_EVENT:
      return 'This ticket belongs to a different event.'
    case SCAN_RESULT.VOID_TICKET:
      return 'This ticket is void or refunded and cannot be accepted.'
    default:
      return 'This ticket is not recognized by the check-in service.'
  }
}

function recordScan(eventId, userId, result, ticketId) {
  const scan = {
    scanId: `scan-demo-${nextScanNumber++}`,
    eventId,
    userId,
    result,
    ticketId,
    scannedAt: new Date().toISOString(),
  }
  scans.push(scan)
  return {
    scanId: scan.scanId,
    result: scan.result,
    ticketId: scan.ticketId,
    scannedAt: scan.scannedAt,
    message: getScanMessage(scan.result),
  }
}

export async function listMyCheckInAssignments(userId, options = {}) {
  const delayMs = options.delayMs ?? DEFAULT_DELAY_MS
  await wait(delayMs)
  requireUser(userId)

  const eventsById = new Map(
    getMockEventRecords().map((event) => [event.eventId, event]),
  )
  return assignments
    .filter(
      (assignment) =>
        assignment.userId === userId && assignment.staffRole === 'usher',
    )
    .map((assignment) => eventsById.get(assignment.eventId))
    .filter(Boolean)
    .map(toCheckInEventView)
    .sort((first, second) => first.startsAt.localeCompare(second.startsAt))
}

export async function getAssignedCheckInEvent(
  userId,
  eventId,
  options = {},
) {
  const delayMs = options.delayMs ?? DEFAULT_DELAY_MS
  await wait(delayMs)
  requireUser(userId)

  return toCheckInEventView(getAssignedEvent(userId, eventId))
}

export async function submitMockScan(
  userId,
  eventId,
  payload,
  options = {},
) {
  const delayMs = options.delayMs ?? DEFAULT_DELAY_MS
  await wait(delayMs)
  requireUser(userId)

  const event = getAssignedEvent(userId, eventId)
  if (event.status !== EVENT_STATUS.PUBLISHED) {
    throw new CheckInServiceError(
      'This event is not open for check-in.',
      {
        code: 'event_not_open',
        status: 409,
      },
    )
  }

  const scanPayload = typeof payload === 'string' ? payload.trim() : ''
  if (!scanPayload) {
    throw new CheckInServiceError('Enter or scan a ticket credential.', {
      code: 'validation_error',
      status: 422,
      fieldErrors: {
        scanPayload: 'Enter or scan a ticket credential.',
      },
    })
  }

  const credentials = [
    ...getMockTicketCredentialRecords(),
    ...OTHER_EVENT_CREDENTIALS,
  ]
  const knownTicket = credentials.find(
    (credential) => credential.scanPayload === scanPayload,
  )

  if (!knownTicket) {
    const result = scanPayload.startsWith(DEMO_CREDENTIAL_PREFIX)
      ? SCAN_RESULT.INVALID_SIGNATURE
      : SCAN_RESULT.UNKNOWN_TICKET
    return recordScan(eventId, userId, result, null)
  }

  if (knownTicket.eventId !== eventId) {
    return recordScan(eventId, userId, SCAN_RESULT.WRONG_EVENT, null)
  }

  if (
    knownTicket.status === 'void' ||
    knownTicket.status === 'refunded'
  ) {
    return recordScan(
      eventId,
      userId,
      SCAN_RESULT.VOID_TICKET,
      knownTicket.ticketId,
    )
  }

  if (knownTicket.status === 'scanned') {
    return recordScan(
      eventId,
      userId,
      SCAN_RESULT.DUPLICATE,
      knownTicket.ticketId,
    )
  }

  const marked = markMockTicketScanned(knownTicket.ticketId)
  if (!marked) {
    return recordScan(
      eventId,
      userId,
      SCAN_RESULT.VOID_TICKET,
      knownTicket.ticketId,
    )
  }

  return recordScan(
    eventId,
    userId,
    SCAN_RESULT.VALID,
    knownTicket.ticketId,
  )
}
