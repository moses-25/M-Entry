import test from 'node:test'
import assert from 'node:assert/strict'
import {
  formatMoneyMinor,
  formatTicketTierSaleWindow,
  getTicketTierAvailabilityBadge,
  getTicketTierAvailableQuantity,
} from './ticketTierPresentation.js'

test('available ticket quantity is derived from total, held, and sold quantities', () => {
  assert.equal(
    getTicketTierAvailableQuantity({
      totalQuantity: 150,
      heldQuantity: 12,
      soldQuantity: 80,
    }),
    58,
  )
  assert.equal(
    getTicketTierAvailableQuantity({
      totalQuantity: 40,
      heldQuantity: 0,
      soldQuantity: 40,
    }),
    0,
  )
  assert.equal(
    getTicketTierAvailableQuantity({
      totalQuantity: 10,
      heldQuantity: 8,
      soldQuantity: 4,
    }),
    0,
  )
  assert.equal(getTicketTierAvailableQuantity({}), 0)
})

test('availability badge distinguishes available, sold out, and zero capacity', () => {
  assert.deepEqual(
    getTicketTierAvailabilityBadge({
      totalQuantity: 10,
      heldQuantity: 1,
      soldQuantity: 2,
    }),
    { label: 'Available', variant: 'success' },
  )
  assert.deepEqual(
    getTicketTierAvailabilityBadge({
      totalQuantity: 10,
      heldQuantity: 0,
      soldQuantity: 10,
    }),
    { label: 'Sold out', variant: 'danger' },
  )
  assert.deepEqual(
    getTicketTierAvailabilityBadge({
      totalQuantity: 0,
      heldQuantity: 0,
      soldQuantity: 0,
    }),
    { label: 'No tickets', variant: 'warning' },
  )
})

test('minor-unit prices format as currency amounts', () => {
  const formatted = formatMoneyMinor(150050, 'KES')

  assert.match(formatted, /1,500\.50/)
  assert.equal(formatMoneyMinor(-1, 'KES'), 'Price not set')
  assert.equal(formatMoneyMinor(undefined, 'KES'), 'Price not set')
})

test('sale windows format both timestamps and fall back safely', () => {
  const window = formatTicketTierSaleWindow({
    saleStartsAt: '2027-01-01T09:00:00.000Z',
    saleEndsAt: '2027-03-01T18:00:00.000Z',
  })
  const invalidWindow = formatTicketTierSaleWindow({})

  assert.match(window, /2027/)
  assert.match(window, /–/)
  assert.equal(invalidWindow, 'Date not set – Date not set')
})
