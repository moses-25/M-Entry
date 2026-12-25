import { getPublicEvent } from '../public/mockPublicEvents.js'
import { getMockTicketTierRecords } from '../events/mockTicketTiers.js'
import { validateCheckoutItems } from './checkoutValidation.js'
import { PAYMENT_STATUS } from './paymentPresentation.js'

const DEFAULT_DELAY_MS = 250

let orders = []
let payments = []
let nextOrderNumber = 2001
let nextPaymentNumber = 5001

function resetState() {
  orders = []
  payments = []
  nextOrderNumber = 2001
  nextPaymentNumber = 5001
}

resetState()

export function resetMockCheckout() {
  resetState()
}

export class CheckoutServiceError extends Error {
  constructor(message, options = {}) {
    super(message)
    this.name = 'CheckoutServiceError'
    this.code = options.code ?? 'checkout_error'
    this.status = options.status ?? null
    this.fieldErrors = options.fieldErrors ?? {}
  }
}

function wait(delayMs) {
  return new Promise((resolve) => {
    setTimeout(resolve, delayMs)
  })
}

function isInventoryReserved(order) {
  return order.status === 'pending' || order.status === 'paid'
}

function getReservedQuantity(tierId) {
  return orders
    .filter(isInventoryReserved)
    .flatMap((order) => order.items)
    .filter((item) => item.tierId === tierId)
    .reduce((quantity, item) => quantity + item.quantity, 0)
}

function getTierOptions(eventId) {
  return getMockTicketTierRecords()
    .filter((tier) => tier.eventId === eventId)
    .map((tier) => {
      const baseAvailable = Math.max(
        0,
        tier.totalQuantity - tier.heldQuantity - tier.soldQuantity,
      )
      return {
        tierId: tier.tierId,
        name: tier.name,
        priceMinor: tier.priceMinor,
        currency: tier.currency,
        availableQuantity: Math.max(
          0,
          baseAvailable - getReservedQuantity(tier.tierId),
        ),
        saleStartsAt: tier.saleStartsAt,
        saleEndsAt: tier.saleEndsAt,
      }
    })
    .sort(
      (first, second) =>
        first.priceMinor - second.priceMinor ||
        first.name.localeCompare(second.name),
    )
}

function getOrderRecord(orderId) {
  return orders.find((order) => order.orderId === orderId)
}

function normalizeRequestedItems(items) {
  if (!Array.isArray(items)) {
    return []
  }
  return items
    .filter((item) => item?.quantity > 0)
    .map((item) => ({ tierId: item.tierId, quantity: item.quantity }))
    .sort((first, second) => first.tierId.localeCompare(second.tierId))
}

function getPaymentRecord(paymentId) {
  return payments.find((payment) => payment.paymentId === paymentId)
}

function getLatestPayment(orderId) {
  const orderPayments = payments.filter(
    (payment) => payment.orderId === orderId,
  )
  return orderPayments[orderPayments.length - 1] ?? null
}

function toOrderView(order) {
  return {
    orderId: order.orderId,
    eventId: order.eventId,
    eventTitle: order.eventTitle,
    status: order.status,
    currency: order.currency,
    items: order.items.map((item) => ({
      tierId: item.tierId,
      tierName: item.tierName,
      quantity: item.quantity,
      unitPriceMinor: item.unitPriceMinor,
      unitFeeMinor: item.unitFeeMinor,
    })),
    totalMinor: order.totalMinor,
    createdAt: order.createdAt,
  }
}

function toPaymentView(payment) {
  return {
    paymentId: payment.paymentId,
    orderId: payment.orderId,
    status: payment.status,
    failureReason: payment.failureReason,
    createdAt: payment.createdAt,
    updatedAt: payment.updatedAt,
  }
}

function toCheckoutView(order) {
  const payment = getLatestPayment(order.orderId)
  return {
    order: toOrderView(order),
    payment: toPaymentView(payment),
  }
}

function createPaymentAttempt(orderId) {
  const now = new Date().toISOString()
  const payment = {
    paymentId: `pay-checkout-${nextPaymentNumber++}`,
    orderId,
    checkoutRequestId: `checkout-request-${nextPaymentNumber}`,
    status: PAYMENT_STATUS.PENDING,
    failureReason: null,
    createdAt: now,
    updatedAt: now,
  }
  payments.push(payment)
  return payment
}

export async function getCheckoutCatalog(eventId, options = {}) {
  const delayMs = options.delayMs ?? DEFAULT_DELAY_MS
  await wait(delayMs)

  const event = await getPublicEvent(eventId, { delayMs: 0 })
  return {
    event,
    tiers: getTierOptions(eventId),
  }
}

export async function createCheckoutOrder(payload, options = {}) {
  const delayMs = options.delayMs ?? DEFAULT_DELAY_MS
  await wait(delayMs)

  if (payload?.idempotencyKey) {
    const existingOrder = orders.find(
      (order) => order.idempotencyKey === payload.idempotencyKey,
    )
    if (existingOrder) {
      const sameRequest =
        existingOrder.eventId === payload?.eventId &&
        JSON.stringify(
          normalizeRequestedItems(existingOrder.items),
        ) === JSON.stringify(normalizeRequestedItems(payload?.items))
      if (!sameRequest) {
        throw new CheckoutServiceError(
          'This idempotency key was already used for a different checkout request.',
          {
            code: 'idempotency_conflict',
            status: 409,
          },
        )
      }
      return toCheckoutView(existingOrder)
    }
  }

  const event = await getPublicEvent(payload?.eventId, { delayMs: 0 })
  const tiers = getTierOptions(event.eventId)
  const fieldErrors = validateCheckoutItems(payload?.items, tiers)
  if (Object.keys(fieldErrors).length > 0) {
    throw new CheckoutServiceError(
      'Please review the selected ticket quantities and try again.',
      {
        code: 'validation_error',
        status: 422,
        fieldErrors,
      },
    )
  }

  const tiersById = new Map(tiers.map((tier) => [tier.tierId, tier]))
  const items = payload.items
    .filter((item) => item.quantity > 0)
    .map((item) => {
      const tier = tiersById.get(item.tierId)
      return {
        tierId: tier.tierId,
        tierName: tier.name,
        quantity: item.quantity,
        unitPriceMinor: tier.priceMinor,
        unitFeeMinor: 0,
      }
    })
  const totalMinor = items.reduce(
    (total, item) =>
      total +
      (item.unitPriceMinor + item.unitFeeMinor) * item.quantity,
    0,
  )
  const now = new Date().toISOString()
  const order = {
    orderId: `ord-checkout-${nextOrderNumber++}`,
    eventId: event.eventId,
    eventTitle: event.title,
    status: 'pending',
    currency: tiers[0].currency,
    items,
    totalMinor,
    idempotencyKey: payload.idempotencyKey ?? null,
    createdAt: now,
  }

  orders.push(order)
  createPaymentAttempt(order.orderId)
  return toCheckoutView(order)
}

export async function getMockPaymentStatus(orderId, paymentId, options = {}) {
  const delayMs = options.delayMs ?? DEFAULT_DELAY_MS
  await wait(delayMs)

  const order = getOrderRecord(orderId)
  const payment = getPaymentRecord(paymentId)
  if (!order || !payment || payment.orderId !== order.orderId) {
    throw new CheckoutServiceError(
      'Payment details could not be found for this order.',
      {
        code: 'payment_not_found',
        status: 404,
      },
    )
  }

  return toPaymentView(payment)
}

export async function retryMockPayment(orderId, options = {}) {
  const delayMs = options.delayMs ?? DEFAULT_DELAY_MS
  await wait(delayMs)

  const order = getOrderRecord(orderId)
  if (!order) {
    throw new CheckoutServiceError('Order could not be found.', {
      code: 'order_not_found',
      status: 404,
    })
  }

  const latestPayment = getLatestPayment(orderId)
  if (
    !latestPayment ||
    ![PAYMENT_STATUS.FAILED, PAYMENT_STATUS.TIMED_OUT].includes(
      latestPayment.status,
    )
  ) {
    throw new CheckoutServiceError(
      'A new payment attempt can only be started after a failed or timed-out payment.',
      {
        code: 'payment_retry_not_allowed',
        status: 409,
      },
    )
  }

  const payment = createPaymentAttempt(orderId)
  return toPaymentView(payment)
}

export function simulateMockProviderResult(
  paymentId,
  status,
  failureReason = null,
) {
  const payment = getPaymentRecord(paymentId)
  if (!payment) {
    throw new CheckoutServiceError('Payment could not be found.', {
      code: 'payment_not_found',
      status: 404,
    })
  }

  const allowedStatuses = [
    PAYMENT_STATUS.SUCCEEDED,
    PAYMENT_STATUS.FAILED,
    PAYMENT_STATUS.TIMED_OUT,
  ]
  if (!allowedStatuses.includes(status)) {
    throw new CheckoutServiceError('Unsupported simulated payment outcome.', {
      code: 'invalid_payment_status',
      status: 400,
    })
  }

  if (payment.status !== PAYMENT_STATUS.PENDING) {
    throw new CheckoutServiceError(
      'This mock payment has already reached a final status.',
      {
        code: 'payment_already_settled',
        status: 409,
      },
    )
  }

  payment.status = status
  payment.failureReason =
    status === PAYMENT_STATUS.SUCCEEDED
      ? null
      : (failureReason ?? 'The provider did not confirm this payment.')
  payment.updatedAt = new Date().toISOString()

  if (status === PAYMENT_STATUS.SUCCEEDED) {
    const order = getOrderRecord(payment.orderId)
    order.status = 'paid'
  }

  return toPaymentView(payment)
}
