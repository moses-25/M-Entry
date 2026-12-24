import test from 'node:test'
import assert from 'node:assert/strict'
import {
  OrderServiceError,
  getOrganizationOrdersOverview,
  resetMockOrders,
} from './mockOrders.js'
import { ORDER_STATUS, TICKET_STATUS } from './orderPresentation.js'

const OWNER_ID = 'mock-user-2'
const MANAGER_ID = 'mock-user-3'
const ATTENDEE_ID = 'mock-user-1'
const NAIROBI_ORG_ID = 'org-nairobi-live'
const COAST_ORG_ID = 'org-coast-culture'

test.beforeEach(() => {
  resetMockOrders()
})

test('organization overview lists scoped orders newest first with attendee tickets', async () => {
  const overview = await getOrganizationOrdersOverview(
    OWNER_ID,
    NAIROBI_ORG_ID,
    { delayMs: 0 },
  )

  assert.deepEqual(
    overview.orders.map((order) => order.orderId),
    [
      'ord-rooftop-1046',
      'ord-rooftop-1045',
      'ord-rooftop-1044',
      'ord-rooftop-1043',
      'ord-rooftop-1042',
      'ord-rooftop-1038',
    ],
  )
  assert.equal(overview.tickets.length, 5)
  assert.ok(
    overview.orders.every(
      (order) =>
        order.eventId === 'evt-rooftop-sessions' &&
        order.eventTitle === 'Rooftop Sessions',
    ),
  )

  const paidOrder = overview.orders.find(
    (order) => order.orderId === 'ord-rooftop-1042',
  )
  assert.equal(paidOrder.status, ORDER_STATUS.PAID)
  assert.equal(paidOrder.buyerType, 'registered')
  assert.equal(paidOrder.totalMinor, 400000)
  assert.equal(paidOrder.currency, 'KES')

  const guestPendingOrder = overview.orders.find(
    (order) => order.orderId === 'ord-rooftop-1043',
  )
  assert.equal(guestPendingOrder.status, ORDER_STATUS.PENDING)
  assert.equal(guestPendingOrder.buyerType, 'guest')

  const partiallyRefunded = overview.orders.find(
    (order) => order.orderId === 'ord-rooftop-1038',
  )
  assert.equal(partiallyRefunded.status, ORDER_STATUS.PARTIALLY_REFUNDED)

  assert.deepEqual(
    overview.tickets.map((ticket) => ticket.status),
    [
      TICKET_STATUS.ISSUED,
      TICKET_STATUS.REFUNDED,
      TICKET_STATUS.ISSUED,
      TICKET_STATUS.ISSUED,
      TICKET_STATUS.ISSUED,
    ],
  )
})

test('overview omits internal identifiers and sensitive ticket fields', async () => {
  const overview = await getOrganizationOrdersOverview(
    MANAGER_ID,
    NAIROBI_ORG_ID,
    { delayMs: 0 },
  )

  for (const order of overview.orders) {
    assert.deepEqual(Object.keys(order).sort(), [
      'buyerType',
      'createdAt',
      'currency',
      'eventId',
      'eventTitle',
      'items',
      'orderId',
      'status',
      'totalMinor',
    ])
    assert.equal('organizationId' in order, false)
    assert.equal('buyerUserId' in order, false)
    assert.equal('idempotencyKey' in order, false)
  }

  for (const ticket of overview.tickets) {
    assert.deepEqual(Object.keys(ticket).sort(), [
      'buyerType',
      'eventId',
      'eventTitle',
      'orderId',
      'status',
      'ticketId',
      'tierId',
      'tierName',
    ])
    assert.equal('organizationId' in ticket, false)
    assert.equal('serial' in ticket, false)
    assert.equal('codeHash' in ticket, false)
    assert.equal('signature' in ticket, false)
  }
})

test('another organization receives an empty overview rather than another organization orders', async () => {
  const overview = await getOrganizationOrdersOverview(
    OWNER_ID,
    COAST_ORG_ID,
    { delayMs: 0 },
  )

  assert.deepEqual(overview, { orders: [], tickets: [] })
})

test('overview requires active membership of the scoped organization', async () => {
  await assert.rejects(
    getOrganizationOrdersOverview(ATTENDEE_ID, NAIROBI_ORG_ID, {
      delayMs: 0,
    }),
    (error) => {
      assert.ok(error instanceof OrderServiceError)
      assert.equal(error.code, 'organization_access_revoked')
      assert.equal(error.status, 403)
      return true
    },
  )
})

test('returned order items cannot mutate mock order state', async () => {
  const first = await getOrganizationOrdersOverview(OWNER_ID, NAIROBI_ORG_ID, {
    delayMs: 0,
  })
  first.orders[0].items[0].quantity = 999
  first.orders[0].totalMinor = 1

  const second = await getOrganizationOrdersOverview(
    OWNER_ID,
    NAIROBI_ORG_ID,
    { delayMs: 0 },
  )
  assert.equal(second.orders[0].items[0].quantity, 1)
  assert.equal(second.orders[0].totalMinor, 200000)
})
