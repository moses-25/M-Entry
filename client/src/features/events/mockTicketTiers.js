import {
  EventServiceError,
  EVENT_STATUS,
  getOrganizationEvent,
} from './mockEvents.js'
import { validateTicketTierPayload } from './ticketTierValidation.js'

const DEFAULT_DELAY_MS = 250

export const MOCK_TICKET_CURRENCY = 'KES'

const EDITABLE_EVENT_STATUSES = new Set([
  EVENT_STATUS.DRAFT,
  EVENT_STATUS.PUBLISHED,
])

const INITIAL_TICKET_TIERS = [
  {
    tierId: 'tier-sound-night-early-bird',
    eventId: 'evt-nairobi-sound-night',
    organizationId: 'org-nairobi-live',
    name: 'Early Bird',
    priceMinor: 150000,
    currency: MOCK_TICKET_CURRENCY,
    totalQuantity: 150,
    heldQuantity: 12,
    soldQuantity: 80,
    saleStartsAt: '2026-12-01T08:00:00.000Z',
    saleEndsAt: '2027-03-15T20:59:00.000Z',
    createdAt: '2026-12-01T09:00:00.000Z',
    updatedAt: '2026-12-18T14:30:00.000Z',
  },
  {
    tierId: 'tier-sound-night-standard',
    eventId: 'evt-nairobi-sound-night',
    organizationId: 'org-nairobi-live',
    name: 'Standard',
    priceMinor: 250000,
    currency: MOCK_TICKET_CURRENCY,
    totalQuantity: 300,
    heldQuantity: 20,
    soldQuantity: 120,
    saleStartsAt: '2027-01-15T08:00:00.000Z',
    saleEndsAt: '2027-03-19T20:59:00.000Z',
    createdAt: '2026-12-01T09:10:00.000Z',
    updatedAt: '2026-12-18T14:35:00.000Z',
  },
  {
    tierId: 'tier-sound-night-vip',
    eventId: 'evt-nairobi-sound-night',
    organizationId: 'org-nairobi-live',
    name: 'VIP',
    priceMinor: 500000,
    currency: MOCK_TICKET_CURRENCY,
    totalQuantity: 40,
    heldQuantity: 0,
    soldQuantity: 40,
    saleStartsAt: '2027-02-01T08:00:00.000Z',
    saleEndsAt: '2027-03-20T17:59:00.000Z',
    createdAt: '2026-12-01T09:20:00.000Z',
    updatedAt: '2026-12-18T14:40:00.000Z',
  },
  {
    tierId: 'tier-rooftop-general',
    eventId: 'evt-rooftop-sessions',
    organizationId: 'org-nairobi-live',
    name: 'General Admission',
    priceMinor: 200000,
    currency: MOCK_TICKET_CURRENCY,
    totalQuantity: 200,
    heldQuantity: 10,
    soldQuantity: 100,
    saleStartsAt: '2026-12-10T08:00:00.000Z',
    saleEndsAt: '2027-05-14T20:59:00.000Z',
    createdAt: '2026-12-05T10:20:00.000Z',
    updatedAt: '2026-12-20T08:50:00.000Z',
  },
  {
    tierId: 'tier-rooftop-table',
    eventId: 'evt-rooftop-sessions',
    organizationId: 'org-nairobi-live',
    name: 'Table for Four',
    priceMinor: 1200000,
    currency: MOCK_TICKET_CURRENCY,
    totalQuantity: 20,
    heldQuantity: 0,
    soldQuantity: 20,
    saleStartsAt: '2027-01-05T08:00:00.000Z',
    saleEndsAt: '2027-05-15T15:59:00.000Z',
    createdAt: '2026-12-05T10:30:00.000Z',
    updatedAt: '2026-12-20T08:55:00.000Z',
  },
]

let ticketTiers = []
let nextTierNumber = 6

function resetState() {
  ticketTiers = INITIAL_TICKET_TIERS.map((tier) => ({ ...tier }))
  nextTierNumber = 6
}

resetState()

export function resetMockTicketTiers() {
  resetState()
}

export function getMockTicketTierRecords() {
  return ticketTiers.map((tier) => ({ ...tier }))
}

export class TicketTierServiceError extends Error {
  constructor(message, options = {}) {
    super(message)
    this.name = 'TicketTierServiceError'
    this.code = options.code ?? 'ticket_tier_error'
    this.status = options.status ?? null
    this.fieldErrors = options.fieldErrors ?? {}
  }
}

function wait(delayMs) {
  return new Promise((resolve) => {
    setTimeout(resolve, delayMs)
  })
}

function toTierView(tier) {
  return { ...tier }
}

async function requireEventAccess(userId, organizationId, eventId) {
  try {
    return await getOrganizationEvent(userId, organizationId, eventId, {
      delayMs: 0,
    })
  } catch (error) {
    if (error instanceof EventServiceError) {
      throw new TicketTierServiceError(error.message, {
        code: error.code,
        status: error.status,
      })
    }
    throw error
  }
}

function assertEventEditable(event) {
  if (!EDITABLE_EVENT_STATUSES.has(event.status)) {
    throw new TicketTierServiceError(
      'Ticket categories cannot be changed for this event in its current status.',
      {
        code: 'event_not_editable',
        status: 409,
      },
    )
  }
}

function findEventTier(organizationId, eventId, tierId) {
  return ticketTiers.find(
    (tier) =>
      tier.organizationId === organizationId &&
      tier.eventId === eventId &&
      tier.tierId === tierId,
  )
}

function assertValidPayload(payload) {
  const fieldErrors = validateTicketTierPayload(payload)
  if (Object.keys(fieldErrors).length > 0) {
    throw new TicketTierServiceError(
      'Please correct the highlighted ticket category details and try again.',
      {
        code: 'validation_error',
        status: 422,
        fieldErrors,
      },
    )
  }
}

export async function listEventTicketTiers(
  userId,
  organizationId,
  eventId,
  options = {},
) {
  const delayMs = options.delayMs ?? DEFAULT_DELAY_MS
  await wait(delayMs)
  await requireEventAccess(userId, organizationId, eventId)

  return ticketTiers
    .filter(
      (tier) =>
        tier.organizationId === organizationId && tier.eventId === eventId,
    )
    .sort(
      (first, second) =>
        first.priceMinor - second.priceMinor ||
        first.tierId.localeCompare(second.tierId),
    )
    .map(toTierView)
}

export async function createEventTicketTier(
  userId,
  organizationId,
  eventId,
  payload = {},
  options = {},
) {
  const delayMs = options.delayMs ?? DEFAULT_DELAY_MS
  await wait(delayMs)
  const event =   await requireEventAccess(userId, organizationId, eventId)
  assertEventEditable(event)
  assertValidPayload(payload)

  const timestamp = new Date().toISOString()
  const tier = {
    tierId: `tier-mock-${nextTierNumber}`,
    eventId,
    organizationId,
    name: payload.name.trim(),
    priceMinor: payload.priceMinor,
    currency: MOCK_TICKET_CURRENCY,
    totalQuantity: payload.totalQuantity,
    heldQuantity: 0,
    soldQuantity: 0,
    saleStartsAt: payload.saleStartsAt,
    saleEndsAt: payload.saleEndsAt,
    createdAt: timestamp,
    updatedAt: timestamp,
  }
  nextTierNumber += 1
  ticketTiers.push(tier)
  return toTierView(tier)
}

export async function updateEventTicketTier(
  userId,
  organizationId,
  eventId,
  tierId,
  payload = {},
  options = {},
) {
  const delayMs = options.delayMs ?? DEFAULT_DELAY_MS
  await wait(delayMs)
  const event = await requireEventAccess(userId, organizationId, eventId)
  assertEventEditable(event)

  const tier = findEventTier(organizationId, eventId, tierId)
  if (!tier) {
    throw new TicketTierServiceError(
      'Ticket category not found for this event.',
      {
        code: 'ticket_tier_not_found',
        status: 404,
      },
    )
  }

  const lockedQuantity = tier.heldQuantity + tier.soldQuantity
  assertValidPayload(payload)
  if (payload.totalQuantity < lockedQuantity) {
    throw new TicketTierServiceError(
      'Total quantity cannot be lower than held and sold tickets.',
      {
        code: 'tier_capacity_conflict',
        status: 409,
        fieldErrors: {
          totalQuantity: `Total quantity cannot be lower than the ${lockedQuantity} held and sold tickets.`,
        },
      },
    )
  }

  tier.name = payload.name.trim()
  tier.priceMinor = payload.priceMinor
  tier.totalQuantity = payload.totalQuantity
  tier.saleStartsAt = payload.saleStartsAt
  tier.saleEndsAt = payload.saleEndsAt
  tier.updatedAt = new Date().toISOString()
  return toTierView(tier)
}

export function setMockTicketTierInventory(
  tierId,
  { heldQuantity, soldQuantity } = {},
) {
  const tier = ticketTiers.find((candidate) => candidate.tierId === tierId)
  if (!tier) {
    return null
  }
  if (
    Number.isSafeInteger(heldQuantity) &&
    heldQuantity >= 0
  ) {
    tier.heldQuantity = heldQuantity
  }
  if (
    Number.isSafeInteger(soldQuantity) &&
    soldQuantity >= 0
  ) {
    tier.soldQuantity = soldQuantity
  }
  tier.updatedAt = new Date().toISOString()
  return toTierView(tier)
}
