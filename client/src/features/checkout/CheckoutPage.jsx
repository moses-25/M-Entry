import { useRef, useState } from 'react'
import { Link, useParams } from 'react-router'
import {
  Badge,
  Button,
  ButtonLink,
  Card,
  FormField,
  Input,
  Spinner,
} from '../../components/index.js'
import {
  formatEventDateTime,
} from '../events/eventPresentation.js'
import { formatMoneyMinor } from '../events/ticketTierPresentation.js'
import { formatOrderDateTime } from '../orders/orderPresentation.js'
import { PublicLayout } from '../public/PublicLayout.jsx'
import {
  getCheckoutSelectionSummary,
  validateCheckoutItems,
} from './checkoutValidation.js'
import { MockCheckoutNotice } from './components/MockCheckoutNotice.jsx'
import {
  createCheckoutOrder,
  getMockPaymentStatus,
  retryMockPayment,
} from './mockCheckout.js'
import {
  PAYMENT_STATUS,
  canRetryPayment,
  getPaymentStatusBadgeVariant,
  getPaymentStatusLabel,
  isPaymentSettled,
} from './paymentPresentation.js'
import { useCheckoutCatalog } from './useCheckoutCatalog.js'

function PaymentPanel({ event, checkout }) {
  const [order] = useState(checkout.order)
  const [payment, setPayment] = useState(checkout.payment)
  const [isChecking, setIsChecking] = useState(false)
  const [isRetrying, setIsRetrying] = useState(false)
  const [actionError, setActionError] = useState(null)
  const [actionNotice, setActionNotice] = useState(null)

  async function checkStatus() {
    setIsChecking(true)
    setActionError(null)
    setActionNotice(null)
    try {
      const nextPayment = await getMockPaymentStatus(
        order.orderId,
        payment.paymentId,
      )
      setPayment(nextPayment)
    } catch (error) {
      setActionError(
        error?.message ?? 'Unable to check the latest payment status.',
      )
    } finally {
      setIsChecking(false)
    }
  }

  async function retryPayment() {
    setIsRetrying(true)
    setActionError(null)
    setActionNotice(null)
    try {
      const nextPayment = await retryMockPayment(order.orderId)
      setPayment(nextPayment)
      setActionNotice(
        'A new payment attempt was started. Confirm its status before treating the order as paid.',
      )
    } catch (error) {
      setActionError(
        error?.message ?? 'Unable to start another payment attempt.',
      )
    } finally {
      setIsRetrying(false)
    }
  }

  const isPending =
    payment.status === PAYMENT_STATUS.PENDING ||
    payment.status === PAYMENT_STATUS.INITIATED
  const canRetry = canRetryPayment(payment.status)
  const settled = isPaymentSettled(payment.status)
  const isBusy = isChecking || isRetrying

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_22rem] lg:items-start">
      <section aria-labelledby="payment-status-heading">
        <Card>
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="mb-1 text-xs font-semibold uppercase tracking-[0.18em] text-(--color-brand-lime)">
                Payment status
              </p>
              <h2 id="payment-status-heading" className="text-2xl">
                {event.title}
              </h2>
            </div>
            <Badge variant={getPaymentStatusBadgeVariant(payment.status)}>
              {getPaymentStatusLabel(payment.status)}
            </Badge>
          </div>

          <dl className="mt-5 grid gap-4 border-t border-(--color-border-subtle) pt-5 sm:grid-cols-2">
            <div>
              <dt className="text-xs font-semibold uppercase tracking-wide text-(--color-text-muted)">
                Order reference
              </dt>
              <dd className="mt-1 break-all">{order.orderId}</dd>
            </div>
            <div>
              <dt className="text-xs font-semibold uppercase tracking-wide text-(--color-text-muted)">
                Payment reference
              </dt>
              <dd className="mt-1 break-all">{payment.paymentId}</dd>
            </div>
            <div>
              <dt className="text-xs font-semibold uppercase tracking-wide text-(--color-text-muted)">
                Total
              </dt>
              <dd className="mt-1 text-xl font-semibold text-(--color-brand-lime)">
                {formatMoneyMinor(order.totalMinor, order.currency)}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-semibold uppercase tracking-wide text-(--color-text-muted)">
                Last status update
              </dt>
              <dd className="mt-1">
                <time dateTime={payment.updatedAt}>
                  {formatOrderDateTime(payment.updatedAt)}
                </time>
              </dd>
            </div>
          </dl>

          <div className="mt-6 border-t border-(--color-border-subtle) pt-5">
            {isPending && (
              <div
                role="status"
                className="rounded-(--radius-md) border border-(--color-warning)/40 bg-(--color-warning)/10 px-4 py-3 text-sm text-(--color-warning)"
              >
                <p className="font-semibold">Awaiting confirmation</p>
                <p className="mt-1">
                  The order is pending until the payment provider confirms
                  payment. This page does not mark the order as paid.
                </p>
              </div>
            )}

            {canRetry && (
              <div
                role="alert"
                className="rounded-(--radius-md) border border-(--color-danger) bg-(--color-danger-badge-bg) px-4 py-3 text-sm text-(--color-danger-badge-text)"
              >
                <p className="font-semibold">
                  {getPaymentStatusLabel(payment.status)}
                </p>
                <p className="mt-1">
                  {payment.failureReason ??
                    'The payment provider did not confirm this payment attempt.'}
                </p>
              </div>
            )}

            {payment.status === PAYMENT_STATUS.SUCCEEDED && (
              <div
                role="status"
                className="rounded-(--radius-md) border border-(--color-success) bg-(--color-success)/15 px-4 py-3 text-sm text-(--color-success)"
              >
                <p className="font-semibold">Payment confirmed</p>
                <p className="mt-1">
                  The latest recorded status is confirmed. Ticket issuance and
                  delivery are not connected to this mock checkout.
                </p>
              </div>
            )}

            {payment.status === PAYMENT_STATUS.REVERSED && (
              <div
                role="alert"
                className="rounded-(--radius-md) border border-(--color-brand-cobalt) bg-(--color-cobalt-badge-bg) px-4 py-3 text-sm text-(--color-cobalt-badge-text)"
              >
                <p className="font-semibold">Payment reversed</p>
                <p className="mt-1">
                  This payment is recorded as reversed. Do not treat the order
                  as paid.
                </p>
              </div>
            )}

            {actionNotice && (
              <p role="status" className="mt-4 text-sm text-(--color-success)">
                {actionNotice}
              </p>
            )}
            {actionError && (
              <p role="alert" className="mt-4 text-sm text-(--color-danger)">
                {actionError}
              </p>
            )}

            <div className="mt-5 flex flex-wrap gap-2">
              {!settled && !canRetry && (
                <Button
                  type="button"
                  variant="secondary"
                  onClick={checkStatus}
                  disabled={isBusy}
                >
                  {isChecking ? 'Checking status…' : 'Check payment status'}
                </Button>
              )}
              {canRetry && (
                <>
                  <Button
                    type="button"
                    onClick={retryPayment}
                    disabled={isBusy}
                  >
                    {isRetrying ? 'Starting payment…' : 'Try payment again'}
                  </Button>
                  <Button
                    type="button"
                    variant="secondary"
                    onClick={checkStatus}
                    disabled={isBusy}
                  >
                    {isChecking ? 'Checking status…' : 'Refresh status'}
                  </Button>
                </>
              )}
            </div>
          </div>
        </Card>
      </section>

      <aside aria-labelledby="checkout-order-summary-heading">
        <Card raised>
          <h2 id="checkout-order-summary-heading" className="text-xl">
            Order summary
          </h2>
          <ul className="mt-4 grid gap-3">
            {order.items.map((item) => (
              <li
                key={item.tierId}
                className="flex flex-wrap justify-between gap-2 text-sm"
              >
                <span>
                  {item.quantity} × {item.tierName}
                </span>
                <span className="text-(--color-text-muted)">
                  {formatMoneyMinor(
                    (item.unitPriceMinor + item.unitFeeMinor) * item.quantity,
                    order.currency,
                  )}
                </span>
              </li>
            ))}
          </ul>
          <div className="mt-4 flex justify-between border-t border-(--color-border-subtle) pt-4 font-semibold">
            <span>Total</span>
            <span>{formatMoneyMinor(order.totalMinor, order.currency)}</span>
          </div>
          <p className="mt-4 text-sm text-(--color-text-muted)">
            Keep this order reference. Checkout state is held in memory only and
            is lost on reload.
          </p>
        </Card>
      </aside>
    </div>
  )
}

function createCheckoutIdempotencyKey() {
  return globalThis.crypto.randomUUID()
}

function getCheckoutPayloadSignature(eventId, items) {
  const normalizedItems = items
    .filter((item) => item.quantity > 0)
    .map((item) => ({ tierId: item.tierId, quantity: item.quantity }))
    .sort((first, second) => first.tierId.localeCompare(second.tierId))

  return JSON.stringify({ eventId, items: normalizedItems })
}

function CheckoutForm({ event, eventId, tiers }) {
  const [quantities, setQuantities] = useState({})
  const [fieldErrors, setFieldErrors] = useState({})
  const [submitError, setSubmitError] = useState(null)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [checkout, setCheckout] = useState(null)
  const isSubmittingRef = useRef(false)
  const idempotencyAttemptRef = useRef(null)
  const summary = getCheckoutSelectionSummary(tiers, quantities)

  async function handleSubmit(submitEvent) {
    submitEvent.preventDefault()
    if (isSubmittingRef.current) {
      return
    }

    setSubmitError(null)

    const items = tiers.map((tier) => ({
      tierId: tier.tierId,
      quantity: Number(quantities[tier.tierId] || 0),
    }))
    const validationErrors = validateCheckoutItems(items, tiers)
    setFieldErrors(validationErrors)
    if (Object.keys(validationErrors).length > 0) {
      return
    }

    const payloadSignature = getCheckoutPayloadSignature(eventId, items)
    if (
      !idempotencyAttemptRef.current ||
      idempotencyAttemptRef.current.signature !== payloadSignature
    ) {
      idempotencyAttemptRef.current = {
        signature: payloadSignature,
        idempotencyKey: createCheckoutIdempotencyKey(),
      }
    }
    const { idempotencyKey } = idempotencyAttemptRef.current

    isSubmittingRef.current = true
    setIsSubmitting(true)
    try {
      const nextCheckout = await createCheckoutOrder({
        eventId,
        items,
        idempotencyKey,
      })
      idempotencyAttemptRef.current = null
      setCheckout(nextCheckout)
    } catch (error) {
      if (error?.code === 'idempotency_conflict') {
        idempotencyAttemptRef.current = null
      }
      setFieldErrors(error?.fieldErrors ?? {})
      setSubmitError(
        error?.message ??
          'Unable to create the order and start payment. Please try again.',
      )
    } finally {
      isSubmittingRef.current = false
      setIsSubmitting(false)
    }
  }

  if (checkout) {
    return <PaymentPanel event={event} checkout={checkout} />
  }

  if (tiers.length === 0) {
    return (
      <Card>
        <h2 className="mb-2 text-xl">No ticket categories available</h2>
        <p className="mb-5 text-(--color-text-muted)">
          This event does not have ticket categories available for public
          checkout yet.
        </p>
        <ButtonLink to={`/events/${event.eventId}`} variant="secondary">
          Back to event
        </ButtonLink>
      </Card>
    )
  }

  return (
    <form onSubmit={handleSubmit} noValidate>
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_22rem] lg:items-start">
        <section aria-labelledby="ticket-selection-heading">
          <Card>
            <h2 id="ticket-selection-heading" className="text-2xl">
              Choose tickets
            </h2>
            <p className="mt-2 text-sm text-(--color-text-muted)">
              {event.venueName} · {event.venueAddress}
            </p>
            <p className="mt-1 text-sm text-(--color-text-muted)">
              <time dateTime={event.startsAt}>
                {formatEventDateTime(event.startsAt)}
              </time>
              {' – '}
              <time dateTime={event.endsAt}>
                {formatEventDateTime(event.endsAt)}
              </time>
            </p>

            <ul className="mt-6 grid gap-4">
              {tiers.map((tier) => {
                const soldOut = tier.availableQuantity === 0
                return (
                  <li
                    key={tier.tierId}
                    className="border-t border-(--color-border-subtle) pt-4 first:border-t-0 first:pt-0"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <h3 className="text-lg">{tier.name}</h3>
                        <p className="mt-1 font-semibold text-(--color-brand-lime)">
                          {formatMoneyMinor(tier.priceMinor, tier.currency)}
                        </p>
                        <p className="mt-1 text-sm text-(--color-text-muted)">
                          {soldOut
                            ? 'Sold out'
                            : `${tier.availableQuantity} available`}
                        </p>
                      </div>
                      <div className="w-32">
                        <FormField
                          id={`quantity-${tier.tierId}`}
                          label={`Quantity for ${tier.name}`}
                          error={fieldErrors[tier.tierId]}
                        >
                          <Input
                            type="number"
                            min="0"
                            max={tier.availableQuantity}
                            step="1"
                            inputMode="numeric"
                            value={quantities[tier.tierId] ?? ''}
                            error={Boolean(fieldErrors[tier.tierId])}
                            disabled={soldOut || isSubmitting}
                            onChange={(changeEvent) => {
                              const value = changeEvent.target.value
                              if (value !== (quantities[tier.tierId] ?? '')) {
                                idempotencyAttemptRef.current = null
                              }
                              setQuantities((current) => ({
                                ...current,
                                [tier.tierId]: value,
                              }))
                              setFieldErrors((current) => {
                                const next = { ...current }
                                delete next[tier.tierId]
                                delete next.items
                                return next
                              })
                            }}
                          />
                        </FormField>
                      </div>
                    </div>
                  </li>
                )
              })}
            </ul>
          </Card>
        </section>

        <aside aria-labelledby="checkout-summary-heading">
          <Card raised>
            <h2 id="checkout-summary-heading" className="text-xl">
              Order summary
            </h2>

            {summary.lines.length === 0 ? (
              <p className="mt-4 text-sm text-(--color-text-muted)">
                Select a quantity for at least one ticket category.
              </p>
            ) : (
              <ul className="mt-4 grid gap-3">
                {summary.lines.map((line) => (
                  <li
                    key={line.tierId}
                    className="flex flex-wrap justify-between gap-2 text-sm"
                  >
                    <span>
                      {line.quantity} × {line.name}
                    </span>
                    <span className="text-(--color-text-muted)">
                      {formatMoneyMinor(line.lineTotalMinor, summary.currency)}
                    </span>
                  </li>
                ))}
              </ul>
            )}

            <div className="mt-4 flex justify-between border-t border-(--color-border-subtle) pt-4 font-semibold">
              <span>Total</span>
              <span>{formatMoneyMinor(summary.totalMinor, summary.currency)}</span>
            </div>
            <p className="mt-2 text-xs text-(--color-text-muted)">
              Mock order fees are zero. Fee policy requires backend approval.
            </p>

            {fieldErrors.items && (
              <p role="alert" className="mt-4 text-sm text-(--color-danger)">
                {fieldErrors.items}
              </p>
            )}
            {submitError && (
              <p role="alert" className="mt-4 text-sm text-(--color-danger)">
                {submitError}
              </p>
            )}

            <Button
              type="submit"
              className="mt-5 w-full"
              disabled={isSubmitting}
            >
              {isSubmitting ? 'Starting checkout…' : 'Continue to payment'}
            </Button>
            <p className="mt-3 text-xs text-(--color-text-muted)">
              This creates a pending order and payment attempt. Payment is not
              complete until backend confirmation.
            </p>
          </Card>
        </aside>
      </div>
    </form>
  )
}

function CheckoutContent({ eventId }) {
  const { status, event, tiers, error, reload } = useCheckoutCatalog({
    eventId,
  })

  if (status === 'loading') {
    return (
      <Card>
        <div className="flex items-center gap-3 text-(--color-text-muted)">
          <Spinner label="Loading checkout options" />
          <p role="status">Loading checkout options…</p>
        </div>
      </Card>
    )
  }

  if (status === 'error') {
    const isNotFound = error?.status === 404
    return (
      <Card role={isNotFound ? undefined : 'alert'}>
        <h2 className="mb-2 text-2xl">
          {isNotFound ? 'Event not available' : 'Unable to load checkout'}
        </h2>
        <p className="mb-5 text-(--color-text-muted)">
          {isNotFound
            ? (error?.message ??
              'This event is not available publicly. Checkout is only available for published events.')
            : (error?.message ??
              'Something went wrong while loading ticket categories for checkout.')}
        </p>
        <div className="flex flex-wrap gap-2">
          {!isNotFound && (
            <Button variant="secondary" onClick={reload}>
              Try again
            </Button>
          )}
          <ButtonLink to="/events" variant="secondary">
            Back to events
          </ButtonLink>
        </div>
      </Card>
    )
  }

  return <CheckoutForm event={event} eventId={eventId} tiers={tiers} />
}

export function CheckoutPage() {
  const { eventId } = useParams()

  return (
    <PublicLayout>
      <div className="mx-auto max-w-5xl">
        <Link
          to={`/events/${eventId}`}
          className="mb-5 inline-block text-sm font-medium text-(--color-brand-lime) underline-offset-4 hover:underline"
        >
          Back to event
        </Link>

        <header className="mb-6">
          <p className="mb-2 text-xs font-semibold uppercase tracking-[0.2em] text-(--color-brand-lime)">
            Checkout
          </p>
          <h1 className="mb-3 text-4xl">Choose tickets</h1>
          <p className="max-w-3xl text-(--color-text-muted)">
            Select ticket quantities and start a payment attempt. Checkout
            creates a pending order; only backend payment confirmation can mark
            it paid.
          </p>
        </header>

        <MockCheckoutNotice />

        <CheckoutContent key={eventId} eventId={eventId} />
      </div>
    </PublicLayout>
  )
}
