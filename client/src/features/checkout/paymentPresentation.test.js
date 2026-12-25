import test from 'node:test'
import assert from 'node:assert/strict'
import {
  PAYMENT_STATUS,
  canRetryPayment,
  getPaymentStatusBadgeVariant,
  getPaymentStatusLabel,
  isPaymentSettled,
} from './paymentPresentation.js'

test('payment status presentation avoids implying confirmation for pending states', () => {
  assert.equal(
    getPaymentStatusLabel(PAYMENT_STATUS.PENDING),
    'Awaiting payment confirmation',
  )
  assert.equal(
    getPaymentStatusLabel(PAYMENT_STATUS.SUCCEEDED),
    'Payment confirmed',
  )
  assert.equal(
    getPaymentStatusBadgeVariant(PAYMENT_STATUS.PENDING),
    'warning',
  )
  assert.equal(
    getPaymentStatusBadgeVariant(PAYMENT_STATUS.FAILED),
    'danger',
  )
})

test('only failed and timed-out payments can be retried', () => {
  assert.equal(canRetryPayment(PAYMENT_STATUS.FAILED), true)
  assert.equal(canRetryPayment(PAYMENT_STATUS.TIMED_OUT), true)
  assert.equal(canRetryPayment(PAYMENT_STATUS.PENDING), false)
  assert.equal(canRetryPayment(PAYMENT_STATUS.SUCCEEDED), false)
})

test('settled payment states exclude pending or failed attempts', () => {
  assert.equal(isPaymentSettled(PAYMENT_STATUS.SUCCEEDED), true)
  assert.equal(isPaymentSettled(PAYMENT_STATUS.REVERSED), true)
  assert.equal(isPaymentSettled(PAYMENT_STATUS.PENDING), false)
  assert.equal(isPaymentSettled(PAYMENT_STATUS.FAILED), false)
})
