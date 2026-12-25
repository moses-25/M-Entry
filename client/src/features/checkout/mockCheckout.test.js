import test from 'node:test'
import assert from 'node:assert/strict'
import { resetMockEvents } from '../events/mockEvents.js'
import { resetMockTicketTiers } from '../events/mockTicketTiers.js'
import {
  CheckoutServiceError,
  createCheckoutOrder,
  getCheckoutCatalog,
  getMockPaymentStatus,
  resetMockCheckout,
  retryMockPayment,
  simulateMockProviderResult,
} from './mockCheckout.js'
import { PAYMENT_STATUS } from './paymentPresentation.js'

const EVENT_ID = 'evt-rooftop-sessions'
const GENERAL_TIER_ID = 'tier-rooftop-general'
const SOLD_OUT_TIER_ID = 'tier-rooftop-table'

test.beforeEach(() => {
  resetMockEvents()
  resetMockTicketTiers()
  resetMockCheckout()
})

test('checkout catalog exposes published ticket tiers and available capacity', async () => {
  const catalog = await getCheckoutCatalog(EVENT_ID, { delayMs: 0 })

  assert.equal(catalog.event.title, 'Rooftop Sessions')
  assert.equal(catalog.event.venueName, 'Sarova Panafric Rooftop')
  assert.equal(catalog.tiers.length, 2)
  assert.deepEqual(
    catalog.tiers.map((tier) => ({
      tierId: tier.tierId,
      name: tier.name,
      priceMinor: tier.priceMinor,
      availableQuantity: tier.availableQuantity,
    })),
    [
      {
        tierId: GENERAL_TIER_ID,
        name: 'General Admission',
        priceMinor: 200000,
        availableQuantity: 90,
      },
      {
        tierId: SOLD_OUT_TIER_ID,
        name: 'Table for Four',
        priceMinor: 1200000,
        availableQuantity: 0,
      },
    ],
  )
})

test('checkout catalog rejects events that are not public', async () => {
  await assert.rejects(
    getCheckoutCatalog('evt-nairobi-sound-night', { delayMs: 0 }),
    (error) => {
      assert.equal(error.status, 404)
      return true
    },
  )
})

test('creating a checkout order records a pending order and payment attempt', async () => {
  const checkout = await createCheckoutOrder(
    {
      eventId: EVENT_ID,
      items: [{ tierId: GENERAL_TIER_ID, quantity: 2 }],
    },
    { delayMs: 0 },
  )

  assert.equal(checkout.order.eventId, EVENT_ID)
  assert.equal(checkout.order.eventTitle, 'Rooftop Sessions')
  assert.equal(checkout.order.status, 'pending')
  assert.equal(checkout.order.totalMinor, 400000)
  assert.equal(checkout.order.currency, 'KES')
  assert.equal(checkout.payment.status, PAYMENT_STATUS.PENDING)
  assert.equal(checkout.payment.failureReason, null)
  assert.equal('checkoutRequestId' in checkout.payment, false)
  assert.equal('idempotencyKey' in checkout.order, false)

  const catalog = await getCheckoutCatalog(EVENT_ID, { delayMs: 0 })
  assert.equal(catalog.tiers[0].availableQuantity, 88)
})

test('idempotent checkout replay reuses the same pending order without double reservation', async () => {
  const payload = {
    eventId: EVENT_ID,
    idempotencyKey: 'checkout-attempt-1',
    items: [{ tierId: GENERAL_TIER_ID, quantity: 2 }],
  }
  const first = await createCheckoutOrder(payload, { delayMs: 0 })
  const replay = await createCheckoutOrder(payload, { delayMs: 0 })

  assert.deepEqual(replay, first)

  await assert.rejects(
    createCheckoutOrder(
      {
        eventId: EVENT_ID,
        idempotencyKey: 'checkout-attempt-1',
        items: [{ tierId: GENERAL_TIER_ID, quantity: 3 }],
      },
      { delayMs: 0 },
    ),
    (error) => {
      assert.ok(error instanceof CheckoutServiceError)
      assert.equal(error.code, 'idempotency_conflict')
      assert.equal(error.status, 409)
      return true
    },
  )

  const catalog = await getCheckoutCatalog(EVENT_ID, { delayMs: 0 })
  assert.equal(catalog.tiers[0].availableQuantity, 88)
})

test('checkout validation errors are scoped to unavailable or invalid selections', async () => {
  await assert.rejects(
    createCheckoutOrder(
      {
        eventId: EVENT_ID,
        items: [{ tierId: SOLD_OUT_TIER_ID, quantity: 1 }],
      },
      { delayMs: 0 },
    ),
    (error) => {
      assert.ok(error instanceof CheckoutServiceError)
      assert.equal(error.code, 'validation_error')
      assert.equal(error.status, 422)
      assert.equal(
        error.fieldErrors[SOLD_OUT_TIER_ID],
        'This ticket category is sold out.',
      )
      return true
    },
  )

  await assert.rejects(
    createCheckoutOrder({ eventId: EVENT_ID, items: [] }, { delayMs: 0 }),
    (error) => {
      assert.ok(error instanceof CheckoutServiceError)
      assert.equal(error.fieldErrors.items, 'Select at least one ticket.')
      return true
    },
  )
})

test('payment status remains pending until a provider result is recorded', async () => {
  const checkout = await createCheckoutOrder(
    {
      eventId: EVENT_ID,
      items: [{ tierId: GENERAL_TIER_ID, quantity: 1 }],
    },
    { delayMs: 0 },
  )

  const pending = await getMockPaymentStatus(
    checkout.order.orderId,
    checkout.payment.paymentId,
    { delayMs: 0 },
  )
  assert.equal(pending.status, PAYMENT_STATUS.PENDING)

  const failed = simulateMockProviderResult(
    pending.paymentId,
    PAYMENT_STATUS.FAILED,
    'Simulated provider decline',
  )
  assert.equal(failed.status, PAYMENT_STATUS.FAILED)
  assert.equal(failed.failureReason, 'Simulated provider decline')

  const refreshed = await getMockPaymentStatus(
    checkout.order.orderId,
    pending.paymentId,
    { delayMs: 0 },
  )
  assert.deepEqual(refreshed, failed)
})

test('failed payment can retry with a new attempt while preserving the pending order hold', async () => {
  const checkout = await createCheckoutOrder(
    {
      eventId: EVENT_ID,
      items: [{ tierId: GENERAL_TIER_ID, quantity: 1 }],
    },
    { delayMs: 0 },
  )
  simulateMockProviderResult(
    checkout.payment.paymentId,
    PAYMENT_STATUS.FAILED,
  )

  const retried = await retryMockPayment(checkout.order.orderId, {
    delayMs: 0,
  })
  assert.equal(retried.status, PAYMENT_STATUS.PENDING)
  assert.notEqual(retried.paymentId, checkout.payment.paymentId)
  assert.equal(retried.orderId, checkout.order.orderId)

  const catalog = await getCheckoutCatalog(EVENT_ID, { delayMs: 0 })
  assert.equal(catalog.tiers[0].availableQuantity, 89)

  await assert.rejects(
    retryMockPayment(checkout.order.orderId, { delayMs: 0 }),
    (error) => {
      assert.ok(error instanceof CheckoutServiceError)
      assert.equal(error.code, 'payment_retry_not_allowed')
      assert.equal(error.status, 409)
      return true
    },
  )
})

test('provider confirmation updates the payment and order status', async () => {
  const checkout = await createCheckoutOrder(
    {
      eventId: EVENT_ID,
      idempotencyKey: 'checkout-confirmed',
      items: [{ tierId: GENERAL_TIER_ID, quantity: 2 }],
    },
    { delayMs: 0 },
  )

  const confirmed = simulateMockProviderResult(
    checkout.payment.paymentId,
    PAYMENT_STATUS.SUCCEEDED,
  )
  assert.equal(confirmed.status, PAYMENT_STATUS.SUCCEEDED)
  assert.equal(confirmed.failureReason, null)

  const replay = await createCheckoutOrder(
    {
      eventId: EVENT_ID,
      idempotencyKey: 'checkout-confirmed',
      items: [{ tierId: GENERAL_TIER_ID, quantity: 2 }],
    },
    { delayMs: 0 },
  )
  assert.equal(replay.order.status, 'paid')
  assert.equal(replay.payment.status, PAYMENT_STATUS.SUCCEEDED)

  const catalog = await getCheckoutCatalog(EVENT_ID, { delayMs: 0 })
  assert.equal(catalog.tiers[0].availableQuantity, 88)
})

test('payment status lookups reject mismatched order and payment references', async () => {
  const first = await createCheckoutOrder(
    {
      eventId: EVENT_ID,
      items: [{ tierId: GENERAL_TIER_ID, quantity: 1 }],
    },
    { delayMs: 0 },
  )
  const second = await createCheckoutOrder(
    {
      eventId: EVENT_ID,
      items: [{ tierId: GENERAL_TIER_ID, quantity: 1 }],
    },
    { delayMs: 0 },
  )

  await assert.rejects(
    getMockPaymentStatus(
      first.order.orderId,
      second.payment.paymentId,
      { delayMs: 0 },
    ),
    (error) => {
      assert.ok(error instanceof CheckoutServiceError)
      assert.equal(error.code, 'payment_not_found')
      assert.equal(error.status, 404)
      return true
    },
  )
})

test('resetting checkout restores capacity and clears mock orders', async () => {
  await createCheckoutOrder(
    {
      eventId: EVENT_ID,
      items: [{ tierId: GENERAL_TIER_ID, quantity: 2 }],
    },
    { delayMs: 0 },
  )
  resetMockCheckout()

  const catalog = await getCheckoutCatalog(EVENT_ID, { delayMs: 0 })
  assert.equal(catalog.tiers[0].availableQuantity, 90)
})
