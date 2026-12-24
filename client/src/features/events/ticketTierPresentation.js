import { formatEventDateTime } from '../events/eventPresentation.js'

const currencyFractionDigits = new Map()

function getCurrencyFractionDigits(currency) {
  if (currencyFractionDigits.has(currency)) {
    return currencyFractionDigits.get(currency)
  }
  let digits = 2
  try {
    const resolved = new Intl.NumberFormat('en', {
      style: 'currency',
      currency,
    }).resolvedOptions()
    digits = resolved.maximumFractionDigits ?? 2
  } catch {
    digits = 2
  }
  currencyFractionDigits.set(currency, digits)
  return digits
}

export function getTicketTierAvailableQuantity(tier) {
  const total = Number.isSafeInteger(tier?.totalQuantity)
    ? tier.totalQuantity
    : 0
  const held = Number.isSafeInteger(tier?.heldQuantity)
    ? tier.heldQuantity
    : 0
  const sold = Number.isSafeInteger(tier?.soldQuantity)
    ? tier.soldQuantity
    : 0
  return Math.max(0, total - held - sold)
}

export function getTicketTierAvailabilityBadge(tier) {
  const available = getTicketTierAvailableQuantity(tier)
  if (available > 0) {
    return { label: 'Available', variant: 'success' }
  }
  if (Number.isSafeInteger(tier?.totalQuantity) && tier.totalQuantity === 0) {
    return { label: 'No tickets', variant: 'warning' }
  }
  return { label: 'Sold out', variant: 'danger' }
}

export function formatMoneyMinor(amountMinor, currency = 'KES') {
  if (!Number.isSafeInteger(amountMinor) || amountMinor < 0) {
    return 'Price not set'
  }
  const normalizedCurrency =
    typeof currency === 'string' && /^[A-Z]{3}$/.test(currency.trim())
      ? currency.trim()
      : 'KES'
  const digits = getCurrencyFractionDigits(normalizedCurrency)
  try {
    return new Intl.NumberFormat(undefined, {
      style: 'currency',
      currency: normalizedCurrency,
    }).format(amountMinor / 10 ** digits)
  } catch {
    return `${normalizedCurrency} ${(amountMinor / 100).toFixed(2)}`
  }
}

export function formatTicketTierSaleWindow(tier) {
  const startsAt = formatEventDateTime(tier?.saleStartsAt)
  const endsAt = formatEventDateTime(tier?.saleEndsAt)
  return `${startsAt} – ${endsAt}`
}
