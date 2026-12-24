import test from 'node:test'
import assert from 'node:assert/strict'
import {
  getCheckoutSelectionSummary,
  validateCheckoutItems,
} from './checkoutValidation.js'

const TIERS = [
  {
    tierId: 'tier-general',
    name: 'General Admission',
    priceMinor: 200000,
    currency: 'KES',
    availableQuantity: 3,
  },
  {
    tierId: 'tier-vip',
    name: 'VIP',
    priceMinor: 500000,
    currency: 'KES',
    availableQuantity: 0,
  },
]

test('checkout validation accepts positive integer quantities within availability', () => {
  assert.deepEqual(
    validateCheckoutItems(
      [
        { tierId: 'tier-general', quantity: 2 },
        { tierId: 'tier-vip', quantity: 0 },
      ],
      TIERS,
    ),
    {},
  )
})

test('checkout validation requires at least one selected ticket', () => {
  assert.deepEqual(validateCheckoutItems([], TIERS), {
    items: 'Select at least one ticket.',
  })
  assert.deepEqual(
    validateCheckoutItems([{ tierId: 'tier-general', quantity: 0 }], TIERS),
    { items: 'Select at least one ticket.' },
  )
})

test('checkout validation rejects unavailable, fractional, and unknown selections', () => {
  assert.deepEqual(
    validateCheckoutItems(
      [{ tierId: 'tier-vip', quantity: 1 }],
      TIERS,
    ),
    { 'tier-vip': 'This ticket category is sold out.' },
  )
  assert.deepEqual(
    validateCheckoutItems(
      [{ tierId: 'tier-general', quantity: 4 }],
      TIERS,
    ),
    { 'tier-general': 'Only 3 available for this ticket category.' },
  )
  assert.deepEqual(
    validateCheckoutItems(
      [{ tierId: 'tier-general', quantity: 1.5 }],
      TIERS,
    ),
    { 'tier-general': 'Enter a whole number of zero or more.' },
  )
  assert.deepEqual(
    validateCheckoutItems(
      [{ tierId: 'tier-missing', quantity: 1 }],
      TIERS,
    ),
    { items: 'One or more selected ticket categories are unavailable.' },
  )
})

test('checkout validation rejects duplicate tier entries', () => {
  assert.deepEqual(
    validateCheckoutItems(
      [
        { tierId: 'tier-general', quantity: 1 },
        { tierId: 'tier-general', quantity: 1 },
      ],
      TIERS,
    ),
    { 'tier-general': 'This ticket category appears more than once.' },
  )
})

test('checkout selection summary totals selected lines', () => {
  const summary = getCheckoutSelectionSummary(TIERS, {
    'tier-general': '2',
    'tier-vip': '',
  })

  assert.equal(summary.totalQuantity, 2)
  assert.equal(summary.totalMinor, 400000)
  assert.equal(summary.currency, 'KES')
  assert.deepEqual(summary.lines, [
    {
      tierId: 'tier-general',
      name: 'General Admission',
      quantity: 2,
      unitPriceMinor: 200000,
      lineTotalMinor: 400000,
    },
  ])
})
