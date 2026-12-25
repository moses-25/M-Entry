import { SCAN_RESULT } from './mockCheckin.js'

const SCAN_RESULT_LABELS = Object.freeze({
  [SCAN_RESULT.VALID]: 'Ticket accepted',
  [SCAN_RESULT.DUPLICATE]: 'Duplicate ticket',
  [SCAN_RESULT.INVALID_SIGNATURE]: 'Invalid credential',
  [SCAN_RESULT.UNKNOWN_TICKET]: 'Unknown ticket',
  [SCAN_RESULT.WRONG_EVENT]: 'Wrong event',
  [SCAN_RESULT.VOID_TICKET]: 'Void or refunded ticket',
})

const SCAN_RESULT_BADGE_VARIANTS = Object.freeze({
  [SCAN_RESULT.VALID]: 'success',
  [SCAN_RESULT.DUPLICATE]: 'warning',
  [SCAN_RESULT.INVALID_SIGNATURE]: 'danger',
  [SCAN_RESULT.UNKNOWN_TICKET]: 'danger',
  [SCAN_RESULT.WRONG_EVENT]: 'danger',
  [SCAN_RESULT.VOID_TICKET]: 'danger',
})

export function getScanResultLabel(result) {
  return SCAN_RESULT_LABELS[result] ?? 'Check-in result unavailable'
}

export function getScanResultBadgeVariant(result) {
  return SCAN_RESULT_BADGE_VARIANTS[result] ?? 'default'
}
