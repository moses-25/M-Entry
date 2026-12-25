import test from 'node:test'
import assert from 'node:assert/strict'
import {
  ORDER_STATUS,
  TICKET_STATUS,
  formatOrderDateTime,
  getBuyerTypeLabel,
  getOrderOverviewSummary,
  getOrderStatusBadgeVariant,
  getOrderStatusLabel,
  getOrderTotalQuantity,
  getTicketStatusBadgeVariant,
  getTicketStatusLabel,
} from './orderPresentation.js'

test('order and ticket statuses have readable labels and badge variants', () => {
  assert.equal(getOrderStatusLabel(ORDER_STATUS.PAID), 'Paid')
  assert.equal(
    getOrderStatusLabel(ORDER_STATUS.PARTIALLY_REFUNDED),
    'Partially refunded',
  )
  assert.equal(getOrderStatusBadgeVariant(ORDER_STATUS.FAILED), 'danger')
  assert.equal(getOrderStatusBadgeVariant(ORDER_STATUS.PAID), 'success')
  assert.equal(getOrderStatusBadgeVariant('unknown'), 'default')
  assert.equal(getTicketStatusLabel(TICKET_STATUS.SCANNED), 'Checked in')
  assert.equal(getTicketStatusBadgeVariant(TICKET_STATUS.ISSUED), 'lime')
  assert.equal(getTicketStatusBadgeVariant(TICKET_STATUS.REFUNDED), 'danger')
})

test('buyer types are described without exposing personal details', () => {
  assert.equal(getBuyerTypeLabel('registered'), 'Registered buyer')
  assert.equal(getBuyerTypeLabel('guest'), 'Guest checkout')
  assert.equal(getBuyerTypeLabel('unknown'), 'Buyer type unavailable')
})

test('order overview summary counts paid orders and ticket lifecycle states', () => {
  const orders = [
    { status: ORDER_STATUS.PAID },
    { status: ORDER_STATUS.PAID },
    { status: ORDER_STATUS.PENDING },
    { status: ORDER_STATUS.REFUNDED },
  ]
  const tickets = [
    { status: TICKET_STATUS.ISSUED },
    { status: TICKET_STATUS.SCANNED },
    { status: TICKET_STATUS.ISSUED },
    { status: TICKET_STATUS.REFUNDED },
    { status: TICKET_STATUS.VOID },
  ]

  assert.deepEqual(getOrderOverviewSummary(orders, tickets), {
    totalOrders: 4,
    paidOrders: 2,
    issuedTickets: 3,
    checkedInTickets: 1,
    refundedTickets: 1,
  })
  assert.deepEqual(getOrderOverviewSummary([], []), {
    totalOrders: 0,
    paidOrders: 0,
    issuedTickets: 0,
    checkedInTickets: 0,
    refundedTickets: 0,
  })
})

test('order ticket quantity adds item quantities and handles missing items', () => {
  assert.equal(
    getOrderTotalQuantity({
      items: [{ quantity: 2 }, { quantity: 1 }],
    }),
    3,
  )
  assert.equal(getOrderTotalQuantity({}), 0)
})

test('order timestamps show a safe fallback for invalid values', () => {
  assert.equal(formatOrderDateTime('not-a-date'), 'Date unavailable')
  assert.notEqual(formatOrderDateTime('2026-12-21T09:15:00.000Z'), '')
})
