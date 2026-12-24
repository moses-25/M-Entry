import { EVENT_STATUS } from './mockEvents.js'

const STATUS_BADGE_VARIANTS = Object.freeze({
  [EVENT_STATUS.DRAFT]: 'default',
  [EVENT_STATUS.PUBLISHED]: 'lime',
  [EVENT_STATUS.CANCELLED]: 'danger',
  [EVENT_STATUS.COMPLETED]: 'cobalt',
})

const STATUS_LABELS = Object.freeze({
  [EVENT_STATUS.DRAFT]: 'Draft',
  [EVENT_STATUS.PUBLISHED]: 'Published',
  [EVENT_STATUS.CANCELLED]: 'Cancelled',
  [EVENT_STATUS.COMPLETED]: 'Completed',
})

const DATE_TIME_FORMATTER = new Intl.DateTimeFormat(undefined, {
  dateStyle: 'medium',
  timeStyle: 'short',
})

export function getEventStatusLabel(status) {
  return STATUS_LABELS[status] ?? status
}

export function getEventStatusBadgeVariant(status) {
  return STATUS_BADGE_VARIANTS[status] ?? 'default'
}

export function canEditEvent(event) {
  return (
    event?.status === EVENT_STATUS.DRAFT ||
    event?.status === EVENT_STATUS.PUBLISHED
  )
}

export function formatEventDateTime(value) {
  const timestamp = Date.parse(value)
  if (Number.isNaN(timestamp)) {
    return 'Date not set'
  }
  return DATE_TIME_FORMATTER.format(new Date(timestamp))
}

export function formatEventDateRange(event) {
  const start = formatEventDateTime(event?.startsAt)
  const end = formatEventDateTime(event?.endsAt)
  return `${start} – ${end}`
}
