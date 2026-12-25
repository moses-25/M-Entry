export const PAYMENT_STATUS = Object.freeze({
  INITIATED: 'initiated',
  PENDING: 'pending',
  SUCCEEDED: 'succeeded',
  FAILED: 'failed',
  TIMED_OUT: 'timed_out',
  REVERSED: 'reversed',
})

const PAYMENT_STATUS_LABELS = Object.freeze({
  [PAYMENT_STATUS.INITIATED]: 'Payment initiated',
  [PAYMENT_STATUS.PENDING]: 'Awaiting payment confirmation',
  [PAYMENT_STATUS.SUCCEEDED]: 'Payment confirmed',
  [PAYMENT_STATUS.FAILED]: 'Payment failed',
  [PAYMENT_STATUS.TIMED_OUT]: 'Payment timed out',
  [PAYMENT_STATUS.REVERSED]: 'Payment reversed',
})

const PAYMENT_STATUS_BADGE_VARIANTS = Object.freeze({
  [PAYMENT_STATUS.INITIATED]: 'default',
  [PAYMENT_STATUS.PENDING]: 'warning',
  [PAYMENT_STATUS.SUCCEEDED]: 'success',
  [PAYMENT_STATUS.FAILED]: 'danger',
  [PAYMENT_STATUS.TIMED_OUT]: 'danger',
  [PAYMENT_STATUS.REVERSED]: 'cobalt',
})

export function getPaymentStatusLabel(status) {
  return PAYMENT_STATUS_LABELS[status] ?? status
}

export function getPaymentStatusBadgeVariant(status) {
  return PAYMENT_STATUS_BADGE_VARIANTS[status] ?? 'default'
}

export function canRetryPayment(status) {
  return status === PAYMENT_STATUS.FAILED || status === PAYMENT_STATUS.TIMED_OUT
}

export function isPaymentSettled(status) {
  return (
    status === PAYMENT_STATUS.SUCCEEDED ||
    status === PAYMENT_STATUS.REVERSED
  )
}
