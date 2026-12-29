import { createElement } from 'react'
import { afterEach, beforeEach, test, vi } from 'vitest'
import assert from 'node:assert/strict'
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router'
import { CheckoutPage } from './CheckoutPage.jsx'
import { CheckoutServiceError } from './mockCheckout.js'

const checkoutMocks = vi.hoisted(() => ({
  createCheckoutOrder: vi.fn(),
  getCheckoutCatalog: vi.fn(),
  getMockPaymentStatus: vi.fn(),
  retryMockPayment: vi.fn(),
}))

vi.mock('./mockCheckout.js', async (importOriginal) => {
  const actual = await importOriginal()
  return {
    ...actual,
    ...checkoutMocks,
  }
})

const FIND_OPTIONS = { timeout: 4000 }
const EVENT_ID = 'evt-rooftop-sessions'
const GENERAL_TIER_ID = 'tier-rooftop-general'
const SOLD_OUT_TIER_ID = 'tier-rooftop-table'
const GENERATED_KEY_PREFIX = '00000000-0000-4000-8000-'

const EVENT = {
  eventId: EVENT_ID,
  title: 'Rooftop Sessions',
  venueName: 'Sarova Panafric Rooftop',
  venueAddress: 'Kenyatta Avenue, Nairobi',
  startsAt: '2026-12-31T18:00:00.000Z',
  endsAt: '2026-12-31T22:00:00.000Z',
}

const TIERS = [
  {
    tierId: GENERAL_TIER_ID,
    name: 'General Admission',
    priceMinor: 200000,
    currency: 'KES',
    availableQuantity: 10,
  },
  {
    tierId: SOLD_OUT_TIER_ID,
    name: 'Table for Four',
    priceMinor: 1200000,
    currency: 'KES',
    availableQuantity: 0,
  },
]

function createCheckoutView() {
  return {
    order: {
      orderId: 'ord-checkout-2001',
      eventId: EVENT_ID,
      eventTitle: 'Rooftop Sessions',
      status: 'pending',
      currency: 'KES',
      items: [
        {
          tierId: GENERAL_TIER_ID,
          tierName: 'General Admission',
          quantity: 2,
          unitPriceMinor: 200000,
          unitFeeMinor: 0,
        },
      ],
      totalMinor: 400000,
      createdAt: '2026-12-25T20:00:00.000Z',
    },
    payment: {
      paymentId: 'pay-checkout-5001',
      orderId: 'ord-checkout-2001',
      status: 'pending',
      failureReason: null,
      createdAt: '2026-12-25T20:00:00.000Z',
      updatedAt: '2026-12-25T20:00:00.000Z',
    },
  }
}

function createDeferred() {
  let resolve
  let reject
  const promise = new Promise((resolvePromise, rejectPromise) => {
    resolve = resolvePromise
    reject = rejectPromise
  })
  return { promise, resolve, reject }
}

function getQuantityInput() {
  return screen.getByLabelText('Quantity for General Admission')
}

function setQuantity(value) {
  fireEvent.change(getQuantityInput(), { target: { value: String(value) } })
}

function getCheckoutForm() {
  return getQuantityInput().closest('form')
}

async function openCheckoutForm() {
  const view = render(
    createElement(
      MemoryRouter,
      { initialEntries: [`/events/${EVENT_ID}/checkout`] },
      createElement(
        Routes,
        null,
        createElement(Route, {
          path: '/events/:eventId/checkout',
          element: createElement(CheckoutPage),
        }),
      ),
    ),
  )
  await screen.findByLabelText(
    'Quantity for General Admission',
    {},
    FIND_OPTIONS,
  )
  return view
}

async function expectPaymentPanel() {
  assert.ok(
    await screen.findByRole(
      'heading',
      { level: 2, name: 'Rooftop Sessions' },
      FIND_OPTIONS,
    ),
  )
}

let generatedKeyCount = 0
let randomUuidSpy

beforeEach(() => {
  checkoutMocks.createCheckoutOrder.mockReset()
  checkoutMocks.getCheckoutCatalog.mockReset()
  checkoutMocks.getMockPaymentStatus.mockReset()
  checkoutMocks.retryMockPayment.mockReset()
  checkoutMocks.getCheckoutCatalog.mockResolvedValue({
    event: EVENT,
    tiers: TIERS,
  })
  generatedKeyCount = 0
  randomUuidSpy = vi
    .spyOn(globalThis.crypto, 'randomUUID')
    .mockImplementation(
      () =>
        `${GENERATED_KEY_PREFIX}${String(++generatedKeyCount).padStart(12, '0')}`,
    )
})

afterEach(() => {
  cleanup()
  randomUuidSpy.mockRestore()
})

test('attaches an idempotency key and blocks duplicate submissions while pending', async () => {
  const deferred = createDeferred()
  checkoutMocks.createCheckoutOrder.mockReturnValueOnce(deferred.promise)
  await openCheckoutForm()
  setQuantity(2)

  const form = getCheckoutForm()
  fireEvent.submit(form)
  fireEvent.submit(form)

  assert.equal(checkoutMocks.createCheckoutOrder.mock.calls.length, 1)
  const [payload] = checkoutMocks.createCheckoutOrder.mock.calls[0]
  assert.deepEqual(payload, {
    eventId: EVENT_ID,
    items: [
      { tierId: GENERAL_TIER_ID, quantity: 2 },
      { tierId: SOLD_OUT_TIER_ID, quantity: 0 },
    ],
    idempotencyKey: `${GENERATED_KEY_PREFIX}000000000001`,
  })
  assert.equal(
    screen.getByRole('button', { name: 'Starting checkout…' }).disabled,
    true,
  )
  assert.equal(getQuantityInput().disabled, true)

  await act(async () => {
    deferred.resolve(createCheckoutView())
  })
  await expectPaymentPanel()
  assert.equal(checkoutMocks.createCheckoutOrder.mock.calls.length, 1)
  assert.equal(
    screen.getByRole('button', { name: 'Check payment status' }).disabled,
    false,
  )
})

test('releases submission after failure and reuses the key for an unchanged retry', async () => {
  checkoutMocks.createCheckoutOrder
    .mockRejectedValueOnce(
      new CheckoutServiceError('Checkout service unavailable. Please try again.', {
        code: 'checkout_unavailable',
        status: 503,
      }),
    )
    .mockResolvedValueOnce(createCheckoutView())
  await openCheckoutForm()
  setQuantity(1)

  fireEvent.submit(getCheckoutForm())
  assert.ok(
    await screen.findByText('Checkout service unavailable. Please try again.'),
  )
  assert.equal(
    screen.getByRole('button', { name: 'Continue to payment' }).disabled,
    false,
  )
  assert.equal(getQuantityInput().disabled, false)
  assert.equal(checkoutMocks.createCheckoutOrder.mock.calls.length, 1)
  const firstKey =
    checkoutMocks.createCheckoutOrder.mock.calls[0][0].idempotencyKey

  await act(async () => {
    fireEvent.submit(getCheckoutForm())
  })
  await expectPaymentPanel()

  assert.equal(checkoutMocks.createCheckoutOrder.mock.calls.length, 2)
  assert.equal(
    checkoutMocks.createCheckoutOrder.mock.calls[1][0].idempotencyKey,
    firstKey,
  )
  assert.equal(generatedKeyCount, 1)
})

test('generates a new key when payload changes and never reuses an abandoned key', async () => {
  checkoutMocks.createCheckoutOrder
    .mockRejectedValueOnce(new CheckoutServiceError('Attempt 1 failed.'))
    .mockRejectedValueOnce(new CheckoutServiceError('Attempt 2 failed.'))
    .mockRejectedValueOnce(new CheckoutServiceError('Attempt 3 failed.'))
  await openCheckoutForm()
  setQuantity(1)

  fireEvent.submit(getCheckoutForm())
  assert.ok(await screen.findByText('Attempt 1 failed.'))
  assert.equal(
    screen.getByRole('button', { name: 'Continue to payment' }).disabled,
    false,
  )

  setQuantity(2)
  fireEvent.submit(getCheckoutForm())
  assert.ok(await screen.findByText('Attempt 2 failed.'))
  assert.equal(
    screen.getByRole('button', { name: 'Continue to payment' }).disabled,
    false,
  )

  setQuantity(1)
  fireEvent.submit(getCheckoutForm())
  assert.ok(await screen.findByText('Attempt 3 failed.'))
  assert.equal(
    screen.getByRole('button', { name: 'Continue to payment' }).disabled,
    false,
  )

  const keys = checkoutMocks.createCheckoutOrder.mock.calls.map(
    ([payload]) => payload.idempotencyKey,
  )
  assert.deepEqual(keys, [
    `${GENERATED_KEY_PREFIX}000000000001`,
    `${GENERATED_KEY_PREFIX}000000000002`,
    `${GENERATED_KEY_PREFIX}000000000003`,
  ])
  assert.equal(generatedKeyCount, 3)
})

test('generates a fresh key for a new logical checkout attempt after completion', async () => {
  checkoutMocks.createCheckoutOrder.mockResolvedValue(createCheckoutView())
  const firstView = await openCheckoutForm()
  setQuantity(1)

  await act(async () => {
    fireEvent.submit(getCheckoutForm())
  })
  await expectPaymentPanel()
  firstView.unmount()

  await openCheckoutForm()
  setQuantity(1)
  await act(async () => {
    fireEvent.submit(getCheckoutForm())
  })
  await expectPaymentPanel()

  const keys = checkoutMocks.createCheckoutOrder.mock.calls.map(
    ([payload]) => payload.idempotencyKey,
  )
  assert.deepEqual(keys, [
    `${GENERATED_KEY_PREFIX}000000000001`,
    `${GENERATED_KEY_PREFIX}000000000002`,
  ])
  assert.equal(generatedKeyCount, 2)
})

test('handles idempotency conflict without locking checkout and retries with a fresh key', async () => {
  checkoutMocks.createCheckoutOrder
    .mockRejectedValueOnce(
      new CheckoutServiceError(
        'This idempotency key was already used for a different checkout request.',
        {
          code: 'idempotency_conflict',
          status: 409,
        },
      ),
    )
    .mockResolvedValueOnce(createCheckoutView())
  await openCheckoutForm()
  setQuantity(1)

  fireEvent.submit(getCheckoutForm())
  assert.ok(
    await screen.findByText(
      'This idempotency key was already used for a different checkout request.',
    ),
  )
  assert.equal(
    screen.getByRole('button', { name: 'Continue to payment' }).disabled,
    false,
  )
  assert.equal(getQuantityInput().disabled, false)
  assert.equal(
    screen.queryByRole('heading', { level: 2, name: 'Rooftop Sessions' }),
    null,
  )
  assert.equal(checkoutMocks.createCheckoutOrder.mock.calls.length, 1)
  const conflictedKey =
    checkoutMocks.createCheckoutOrder.mock.calls[0][0].idempotencyKey

  await act(async () => {
    fireEvent.submit(getCheckoutForm())
  })
  await expectPaymentPanel()

  assert.equal(checkoutMocks.createCheckoutOrder.mock.calls.length, 2)
  assert.notEqual(
    checkoutMocks.createCheckoutOrder.mock.calls[1][0].idempotencyKey,
    conflictedKey,
  )
  assert.equal(generatedKeyCount, 2)
})
