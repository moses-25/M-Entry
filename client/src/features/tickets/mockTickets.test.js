import test from 'node:test'
import assert from 'node:assert/strict'
import {
  TicketServiceError,
  TICKET_STATUS,
  getMyTicket,
  listMyTickets,
  resetMockTickets,
} from './mockTickets.js'

const AMINA_ID = 'mock-user-1'
const OTHER_USER_ID = 'mock-user-2'
const ISSUED_TICKET_ID = 'tkt-wallet-1001'
const REFUNDED_TICKET_ID = 'tkt-wallet-1003'

test.beforeEach(() => {
  resetMockTickets()
})

test('ticket wallet lists only the signed-in user tickets newest first', async () => {
  const tickets = await listMyTickets(AMINA_ID, { delayMs: 0 })

  assert.deepEqual(
    tickets.map((ticket) => ticket.ticketId),
    ['tkt-wallet-1001', 'tkt-wallet-1002', 'tkt-wallet-1003'],
  )
  assert.ok(tickets.every((ticket) => ticket.eventTitle === 'Rooftop Sessions'))

  assert.ok(
    tickets.every((ticket) => !Object.hasOwn(ticket, 'qrPayload')),
  )

  const refunded = tickets.find(
    (ticket) => ticket.ticketId === REFUNDED_TICKET_ID,
  )
  assert.equal(refunded.status, TICKET_STATUS.REFUNDED)
  const refundedDetail = await getMyTicket(AMINA_ID, REFUNDED_TICKET_ID, {
    delayMs: 0,
  })
  assert.equal(refundedDetail.qrPayload, null)
})

test('ticket views omit internal ownership and signature material', async () => {
  const ticket = await getMyTicket(AMINA_ID, ISSUED_TICKET_ID, { delayMs: 0 })

  assert.deepEqual(Object.keys(ticket).sort(), [
    'endsAt',
    'eventId',
    'eventTitle',
    'issuedAt',
    'orderId',
    'qrPayload',
    'startsAt',
    'status',
    'ticketId',
    'tierId',
    'tierName',
    'venueAddress',
    'venueName',
  ])
  assert.equal('ownerUserId' in ticket, false)
  assert.equal('signature' in ticket, false)
  assert.equal('codeHash' in ticket, false)
  assert.equal('serial' in ticket, false)
  assert.ok(ticket.qrPayload.startsWith('m-entry-demo-ticket:'))
})

test('ticket lookup is scoped to the owner and hides other users tickets', async () => {
  await assert.rejects(
    getMyTicket(OTHER_USER_ID, ISSUED_TICKET_ID, { delayMs: 0 }),
    (error) => {
      assert.ok(error instanceof TicketServiceError)
      assert.equal(error.code, 'ticket_not_found')
      assert.equal(error.status, 404)
      return true
    },
  )
  assert.deepEqual(
    await listMyTickets(OTHER_USER_ID, { delayMs: 0 }),
    [],
  )
})

test('ticket retrieval requires an authenticated user reference', async () => {
  await assert.rejects(
    listMyTickets('', { delayMs: 0 }),
    (error) => {
      assert.ok(error instanceof TicketServiceError)
      assert.equal(error.code, 'authentication_required')
      assert.equal(error.status, 401)
      return true
    },
  )
  await assert.rejects(
    getMyTicket('', ISSUED_TICKET_ID, { delayMs: 0 }),
    (error) => {
      assert.ok(error instanceof TicketServiceError)
      assert.equal(error.status, 401)
      return true
    },
  )
})

test('ticket details cannot mutate shared mock ticket data', async () => {
  const first = await getMyTicket(AMINA_ID, ISSUED_TICKET_ID, { delayMs: 0 })
  first.tierName = 'Changed locally'
  first.qrPayload = 'changed'

  const second = await getMyTicket(AMINA_ID, ISSUED_TICKET_ID, { delayMs: 0 })
  assert.equal(second.tierName, 'General Admission')
  assert.notEqual(second.qrPayload, 'changed')
})
