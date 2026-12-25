export function validateCheckoutItems(items, tiers) {
  const fieldErrors = {}

  if (!Array.isArray(items) || items.length === 0) {
    return { items: 'Select at least one ticket.' }
  }

  const tiersById = new Map(tiers.map((tier) => [tier.tierId, tier]))
  const seenTierIds = new Set()
  let requestedQuantity = 0

  for (const item of items) {
    const tierId = item?.tierId
    const quantity = item?.quantity
    const tier = tiersById.get(tierId)

    if (!tier) {
      fieldErrors.items = 'One or more selected ticket categories are unavailable.'
      continue
    }

    if (seenTierIds.has(tierId)) {
      fieldErrors[tierId] = 'This ticket category appears more than once.'
      continue
    }
    seenTierIds.add(tierId)

    if (!Number.isInteger(quantity) || quantity < 0) {
      fieldErrors[tierId] = 'Enter a whole number of zero or more.'
      continue
    }

    if (quantity === 0) {
      continue
    }

    if (quantity > tier.availableQuantity) {
      fieldErrors[tierId] =
        tier.availableQuantity === 0
          ? 'This ticket category is sold out.'
          : `Only ${tier.availableQuantity} available for this ticket category.`
      continue
    }

    requestedQuantity += quantity
  }

  if (requestedQuantity === 0 && Object.keys(fieldErrors).length === 0) {
    fieldErrors.items = 'Select at least one ticket.'
  }

  return fieldErrors
}

export function getCheckoutSelectionSummary(tiers, quantities) {
  const lines = []
  let totalQuantity = 0
  let totalMinor = 0

  for (const tier of tiers) {
    const rawQuantity = quantities[tier.tierId] ?? ''
    const quantity = Number(rawQuantity || 0)

    if (!Number.isFinite(quantity) || quantity <= 0) {
      continue
    }

    const lineTotalMinor = tier.priceMinor * quantity
    lines.push({
      tierId: tier.tierId,
      name: tier.name,
      quantity,
      unitPriceMinor: tier.priceMinor,
      lineTotalMinor,
    })
    totalQuantity += quantity
    totalMinor += lineTotalMinor
  }

  return {
    lines,
    totalQuantity,
    totalMinor,
    currency: tiers[0]?.currency ?? 'KES',
  }
}
