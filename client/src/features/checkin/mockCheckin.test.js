import test from 'node:test'
import assert from 'node:assert/strict'
import {
  cancelOrganizationEvent,
  resetMockEvents,
} from '../events/mockEvents.js'
import {
  getMyTicket,
  resetMockTickets,
  TICKET_STATUS,
} from '../tickets/mockTickets.js'
import {
  CheckInServiceError,
  SCAN_RESULT,
  getAssignedCheckInEvent,
  listMyCheckInAssignments,
  resetMockCheckIn,
  submitMockScan,
} from './mockCheckin.js'

const OWNER_ID = 'mock-user-2'
const USHER_ID = 'mock-user-4'
const ATTENDEE_ID = 'mock-user-1'
const NAIROBI_ORG_ID = 'org-nairobi-live'
const EVENT_ID = 'evt-rooftop-sessions'
const OTHER_EVENT_ID = 'evt-lamu-heritage-concert'
const FIRST_TICKET_ID = 'tkt-wallet-1001'
const FIRST_PAYLOAD =
  'm-entry-demo-ticket:tkt-wallet-1001:mock-server-issued-not-valid-9101'
const SECOND_PAYLOAD =
  'm-entry-demo-ticket:tkt-wallet-1002:mock-server-issued-not-valid-9102'
const REFUNDED_PAYLOAD =
  'm-entry-demo-ticket:tkt-wallet-1003:mock-server-issued-not-valid-9103'
const WRONG_EVENT_PAYLOAD =
  'm-entry-demo-ticket:tkt-lamu-legacy-9201:mock-server-issued-not-valid-9201'

test.beforeEach(() => {
  resetMockEvents()
  resetMockTickets()
  resetMockCheckIn()
})

test('usher assignment list is scoped to assigned check-in tasks', async () => {
  const events = await listMyCheckInAssignments(USHER_ID, { delayMs: 0 })

  assert.equal(events.length, 1)
  assert.deepEqual(events[0], {
    eventId: EVENT_ID,
    title: 'Rooftop Sessions',
    venueName: 'Sarova Panafric Rooftop',
    venueAddress: 'Kenyatta Avenue, Nairobi',
    startsAt: '2027-05-15T16:00:00.000Z',
    endsAt: '2027-05-15T21:00:00.000Z',
    eventStatus: 'PUBLISHED',
    checkInAvailable: true,
  })
  assert.deepEqual(
    await listMyCheckInAssignments(OWNER_ID, { delayMs: 0 }),
    [],
  )
})

test('check-in event access requires the matching usher assignment', async () => {
  const event = await getAssignedCheckInEvent(USHER_ID, EVENT_ID, {
    delayMs: 0,
  })
  assert.equal(event.eventId, EVENT_ID)

  for (const [userId, eventId] of [
    [OWNER_ID, EVENT_ID],
    [USHER_ID, OTHER_EVENT_ID],
  ]) {
    await assert.rejects(
      getAssignedCheckInEvent(userId, eventId, { delayMs: 0 }),
      (error) => {
        assert.ok(error instanceof CheckInServiceError)
        assert.equal(error.code, 'checkin_access_denied')
        assert.equal(error.status, 403)
        return true
      },
    )
  }

  await assert.rejects(
    listMyCheckInAssignments('', { delayMs: 0 }),
    (error) => {
      assert.ok(error instanceof CheckInServiceError)
      assert.equal(error.code, 'authentication_required')
      assert.equal(error.status, 401)
      return true
    },
  )
})

test('valid scan marks the ticket checked in and a second scan is duplicate', async () => {
  const accepted = await submitMockScan(USHER_ID, EVENT_ID, FIRST_PAYLOAD, {
    delayMs: 0,
  })

  assert.equal(accepted.result, SCAN_RESULT.VALID)
  assert.equal(accepted.ticketId, FIRST_TICKET_ID)
  assert.equal(accepted.message, 'Ticket accepted for check-in.')
  assert.equal('scanPayload' in accepted, false)
  assert.ok(accepted.scanId.startsWith('scan-demo-'))

  const ticket = await getMyTicket(ATTENDEE_ID, FIRST_TICKET_ID, {
    delayMs: 0,
  })
  assert.equal(ticket.status, TICKET_STATUS.SCANNED)

  const duplicate = await submitMockScan(USHER_ID, EVENT_ID, FIRST_PAYLOAD, {
    delayMs: 0,
  })
  assert.equal(duplicate.result, SCAN_RESULT.DUPLICATE)
  assert.equal(duplicate.ticketId, FIRST_TICKET_ID)
  assert.notEqual(duplicate.scanId, accepted.scanId)
})

test('scan results report void, wrong-event, invalid, and unknown credentials', async () => {
  const secondAccepted = await submitMockScan(
    USHER_ID,
    EVENT_ID,
    SECOND_PAYLOAD,
    { delayMs: 0 },
  )
  assert.equal(secondAccepted.result, SCAN_RESULT.VALID)

  const voided = await submitMockScan(USHER_ID, EVENT_ID, REFUNDED_PAYLOAD, {
    delayMs: 0,
  })
  assert.equal(voided.result, SCAN_RESULT.VOID_TICKET)
  assert.equal(voided.ticketId, 'tkt-wallet-1003')

  const wrongEvent = await submitMockScan(
    USHER_ID,
    EVENT_ID,
    WRONG_EVENT_PAYLOAD,
    { delayMs: 0 },
  )
  assert.equal(wrongEvent.result, SCAN_RESULT.WRONG_EVENT)
  assert.equal(wrongEvent.ticketId, null)

  const invalid = await submitMockScan(
    USHER_ID,
    EVENT_ID,
    'm-entry-demo-ticket:tampered',
    { delayMs: 0 },
  )
  assert.equal(invalid.result, SCAN_RESULT.INVALID_SIGNATURE)
  assert.equal(invalid.ticketId, null)

  const unknown = await submitMockScan(USHER_ID, EVENT_ID, 'not-a-ticket', {
    delayMs: 0,
  })
  assert.equal(unknown.result, SCAN_RESULT.UNKNOWN_TICKET)
  assert.equal(unknown.ticketId, null)
})

test('empty scan payload returns field validation errors', async () => {
  await assert.rejects(
    submitMockScan(USHER_ID, EVENT_ID, '   ', { delayMs: 0 }),
    (error) => {
      assert.ok(error instanceof CheckInServiceError)
      assert.equal(error.code, 'validation_error')
      assert.equal(error.status, 422)
      assert.equal(
        error.fieldErrors.scanPayload,
        'Enter or scan a ticket credential.',
      )
      return true
    },
  )
})

test('unassigned users cannot submit scans', async () => {
  await assert.rejects(
    submitMockScan(OWNER_ID, EVENT_ID, FIRST_PAYLOAD, { delayMs: 0 }),
    (error) => {
      assert.ok(error instanceof CheckInServiceError)
      assert.equal(error.code, 'checkin_access_denied')
      assert.equal(error.status, 403)
      return true
    },
  )

  const ticket = await getMyTicket(ATTENDEE_ID, FIRST_TICKET_ID, {
    delayMs: 0,
  })
  assert.equal(ticket.status, TICKET_STATUS.ISSUED)
})

test('cancelled assigned events become unavailable for check-in and scanning', async () => {
  await cancelOrganizationEvent(OWNER_ID, NAIROBI_ORG_ID, EVENT_ID, {
    delayMs: 0,
  })

  const event = await getAssignedCheckInEvent(USHER_ID, EVENT_ID, {
    delayMs: 0,
  })
  assert.equal(event.eventStatus, 'CANCELLED')
  assert.equal(event.checkInAvailable, false)

  const assignments = await listMyCheckInAssignments(USHER_ID, {
    delayMs: 0,
  })
  assert.equal(assignments[0].checkInAvailable, false)

  await assert.rejects(
    submitMockScan(USHER_ID, EVENT_ID, FIRST_PAYLOAD, { delayMs: 0 }),
    (error) => {
      assert.ok(error instanceof CheckInServiceError)
      assert.equal(error.code, 'event_not_open')
      assert.equal(error.status, 409)
      return true
    },
  )

  const ticket = await getMyTicket(ATTENDEE_ID, FIRST_TICKET_ID, {
    delayMs: 0,
  })
  assert.equal(ticket.status, TICKET_STATUS.ISSUED)
})
