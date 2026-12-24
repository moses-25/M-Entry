export const EVENT_FIELD_LIMITS = Object.freeze({
  title: 160,
  description: 2000,
  venueName: 160,
  venueAddress: 255,
})

export const EVENT_FIELD_ORDER = Object.freeze([
  'title',
  'description',
  'venueName',
  'venueAddress',
  'startsAt',
  'endsAt',
])

function textValue(value) {
  return typeof value === 'string' ? value : ''
}

function parseTimestamp(value) {
  const raw = textValue(value).trim()
  if (!raw) {
    return null
  }
  const timestamp = Date.parse(raw)
  return Number.isNaN(timestamp) ? null : timestamp
}

export function validateEventForm(values = {}) {
  const errors = {}

  const title = textValue(values.title).trim()
  if (!title) {
    errors.title = 'Enter an event title.'
  } else if (title.length > EVENT_FIELD_LIMITS.title) {
    errors.title = `Event title must be ${EVENT_FIELD_LIMITS.title} characters or fewer.`
  }

  const description = textValue(values.description).trim()
  if (description.length > EVENT_FIELD_LIMITS.description) {
    errors.description = `Description must be ${EVENT_FIELD_LIMITS.description} characters or fewer.`
  }

  const venueName = textValue(values.venueName).trim()
  if (!venueName) {
    errors.venueName = 'Enter a venue name.'
  } else if (venueName.length > EVENT_FIELD_LIMITS.venueName) {
    errors.venueName = `Venue name must be ${EVENT_FIELD_LIMITS.venueName} characters or fewer.`
  }

  const venueAddress = textValue(values.venueAddress).trim()
  if (!venueAddress) {
    errors.venueAddress = 'Enter a venue address.'
  } else if (venueAddress.length > EVENT_FIELD_LIMITS.venueAddress) {
    errors.venueAddress = `Venue address must be ${EVENT_FIELD_LIMITS.venueAddress} characters or fewer.`
  }

  const startsAtTimestamp = parseTimestamp(values.startsAt)
  if (startsAtTimestamp === null) {
    errors.startsAt = 'Enter a valid start date and time.'
  }

  const endsAtTimestamp = parseTimestamp(values.endsAt)
  if (endsAtTimestamp === null) {
    errors.endsAt = 'Enter a valid end date and time.'
  } else if (
    startsAtTimestamp !== null &&
    endsAtTimestamp <= startsAtTimestamp
  ) {
    errors.endsAt = 'End date and time must be after the start date and time.'
  }

  return errors
}

function toIsoString(value) {
  const timestamp = parseTimestamp(value)
  return timestamp === null ? '' : new Date(timestamp).toISOString()
}

export function buildEventPayload(values = {}) {
  return {
    title: textValue(values.title).trim(),
    description: textValue(values.description).trim(),
    venueName: textValue(values.venueName).trim(),
    venueAddress: textValue(values.venueAddress).trim(),
    startsAt: toIsoString(values.startsAt),
    endsAt: toIsoString(values.endsAt),
  }
}

export function toDateTimeLocalValue(value) {
  const timestamp = parseTimestamp(value)
  if (timestamp === null) {
    return ''
  }
  const date = new Date(timestamp)
  const pad = (part) => String(part).padStart(2, '0')
  return [
    `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`,
    `${pad(date.getHours())}:${pad(date.getMinutes())}`,
  ].join('T')
}

export function validateEventPayload(payload = {}) {
  return validateEventForm(payload)
}
