export const TICKET_TIER_FIELD_LIMITS = Object.freeze({
  name: 100,
})

export const TICKET_TIER_FIELD_ORDER = Object.freeze([
  'name',
  'price',
  'totalQuantity',
  'saleStartsAt',
  'saleEndsAt',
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

function toIsoString(value) {
  const timestamp = parseTimestamp(value)
  return timestamp === null ? '' : new Date(timestamp).toISOString()
}

export function parsePriceToMinorUnits(value) {
  const raw = textValue(value).trim()
  const match = /^(\d+)(?:\.(\d{1,2}))?$/.exec(raw)
  if (!match) {
    return null
  }
  const wholeUnits = Number(match[1])
  const fractionalUnits = (match[2] ?? '').padEnd(2, '0')
  const minorUnits = wholeUnits * 100 + Number(fractionalUnits)
  return Number.isSafeInteger(minorUnits) ? minorUnits : null
}

export function formatPriceMinorForInput(priceMinor) {
  if (!Number.isSafeInteger(priceMinor) || priceMinor < 0) {
    return ''
  }
  const wholeUnits = Math.floor(priceMinor / 100)
  const fractionalUnits = String(priceMinor % 100).padStart(2, '0')
  return `${wholeUnits}.${fractionalUnits}`
}

function parseQuantityInput(value) {
  const raw = textValue(value).trim()
  if (!/^\d+$/.test(raw)) {
    return null
  }
  const quantity = Number(raw)
  return Number.isSafeInteger(quantity) ? quantity : null
}

export function validateTicketTierForm(values = {}, options = {}) {
  const lockedQuantity = Number.isSafeInteger(options.lockedQuantity)
    ? options.lockedQuantity
    : 0
  const errors = {}

  const name = textValue(values.name).trim()
  if (!name) {
    errors.name = 'Enter a ticket category name.'
  } else if (name.length > TICKET_TIER_FIELD_LIMITS.name) {
    errors.name = `Ticket category name must be ${TICKET_TIER_FIELD_LIMITS.name} characters or fewer.`
  }

  const price = textValue(values.price).trim()
  if (!price) {
    errors.price = 'Enter a ticket price.'
  } else if (!/^\d+(?:\.\d{1,2})?$/.test(price)) {
    errors.price = 'Enter a price with up to two decimal places.'
  } else if (parsePriceToMinorUnits(price) === null) {
    errors.price = 'Enter a valid ticket price.'
  }

  const quantity = textValue(values.totalQuantity).trim()
  if (!quantity) {
    errors.totalQuantity = 'Enter a total ticket quantity.'
  } else if (!/^\d+$/.test(quantity)) {
    errors.totalQuantity = 'Enter a whole number of tickets.'
  } else {
    const parsedQuantity = parseQuantityInput(quantity)
    if (parsedQuantity === null) {
      errors.totalQuantity = 'Total ticket quantity is too large.'
    } else if (lockedQuantity > 0 && parsedQuantity < lockedQuantity) {
      errors.totalQuantity = `Total quantity cannot be lower than the ${lockedQuantity} held and sold tickets.`
    }
  }

  const saleStartsTimestamp = parseTimestamp(values.saleStartsAt)
  if (saleStartsTimestamp === null) {
    errors.saleStartsAt = 'Enter a valid sale start date and time.'
  }

  const saleEndsTimestamp = parseTimestamp(values.saleEndsAt)
  if (saleEndsTimestamp === null) {
    errors.saleEndsAt = 'Enter a valid sale end date and time.'
  } else if (
    saleStartsTimestamp !== null &&
    saleEndsTimestamp <= saleStartsTimestamp
  ) {
    errors.saleEndsAt =
      'Sale end date and time must be after the sale start date and time.'
  }

  return errors
}

export function buildTicketTierPayload(values = {}) {
  return {
    name: textValue(values.name).trim(),
    priceMinor: parsePriceToMinorUnits(values.price),
    totalQuantity: parseQuantityInput(values.totalQuantity),
    saleStartsAt: toIsoString(values.saleStartsAt),
    saleEndsAt: toIsoString(values.saleEndsAt),
  }
}

export function validateTicketTierPayload(payload = {}) {
  const errors = {}

  const name = textValue(payload.name).trim()
  if (!name) {
    errors.name = 'Enter a ticket category name.'
  } else if (name.length > TICKET_TIER_FIELD_LIMITS.name) {
    errors.name = `Ticket category name must be ${TICKET_TIER_FIELD_LIMITS.name} characters or fewer.`
  }

  if (
    !Number.isSafeInteger(payload.priceMinor) ||
    payload.priceMinor < 0
  ) {
    errors.priceMinor = 'Price must be a non-negative amount in minor units.'
  }

  if (
    !Number.isSafeInteger(payload.totalQuantity) ||
    payload.totalQuantity < 0
  ) {
    errors.totalQuantity = 'Enter a whole number of tickets.'
  }

  const saleStartsTimestamp = parseTimestamp(payload.saleStartsAt)
  if (saleStartsTimestamp === null) {
    errors.saleStartsAt = 'Enter a valid sale start date and time.'
  }

  const saleEndsTimestamp = parseTimestamp(payload.saleEndsAt)
  if (saleEndsTimestamp === null) {
    errors.saleEndsAt = 'Enter a valid sale end date and time.'
  } else if (
    saleStartsTimestamp !== null &&
    saleEndsTimestamp <= saleStartsTimestamp
  ) {
    errors.saleEndsAt =
      'Sale end date and time must be after the sale start date and time.'
  }

  return errors
}

export function toTicketTierDateTimeLocalValue(value) {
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
