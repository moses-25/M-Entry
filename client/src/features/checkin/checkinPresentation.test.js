import test from 'node:test'
import assert from 'node:assert/strict'
import {
  getScanResultBadgeVariant,
  getScanResultLabel,
} from './checkinPresentation.js'
import { SCAN_RESULT } from './mockCheckin.js'

test('scan results have explicit labels and semantic badge variants', () => {
  assert.equal(getScanResultLabel(SCAN_RESULT.VALID), 'Ticket accepted')
  assert.equal(getScanResultLabel(SCAN_RESULT.WRONG_EVENT), 'Wrong event')
  assert.equal(
    getScanResultBadgeVariant(SCAN_RESULT.VALID),
    'success',
  )
  assert.equal(
    getScanResultBadgeVariant(SCAN_RESULT.DUPLICATE),
    'warning',
  )
  assert.equal(
    getScanResultBadgeVariant(SCAN_RESULT.INVALID_SIGNATURE),
    'danger',
  )
  assert.equal(getScanResultBadgeVariant('unknown'), 'default')
  assert.equal(
    getScanResultLabel('unknown'),
    'Check-in result unavailable',
  )
})
