import test from 'node:test'
import assert from 'node:assert/strict'
import {
  EVENT_STATUS,
  resetMockEvents,
  setMockEventStatus,
} from './mockEvents.js'
import {
  MOCK_TICKET_CURRENCY,
  TicketTierServiceError,
  createEventTicketTier,
  listEventTicketTiers,
  resetMockTicketTiers,
  setMockTicketTierInventory,
  updateEventTicketTier,
} from './mockTicketTiers.js'
import { buildTicketTierPayload } from './ticketTierValidation.js'

const OWNER_ID = 'mock-user-2'
const MANAGER_ID = 'mock-user-3'
const ATTENDEE_ID = 'mock-user-1'
const NAIROBI_ORG_ID = 'org-nairobi-live'
const COAST_ORG_ID = 'org-coast-culture'
const SOUND_NIGHT_EVENT_ID = 'evt-nairobi-sound-night'
const ROOFTOP_EVENT_ID = 'evt-rooftop-sessions'
const CANCELLED_EVENT_ID = 'evt-lamu-heritage-concert'

const VALID_FORM_VALUES = {
  name: '  Backstage Pass  ',
  price: '3200.50',
  totalQuantity: '75',
  saleStartsAt: '2027-01-10T09:00',
  saleEndsAt: '2027-03-18T18:00',
}

test.beforeEach(() => {
  resetMockEvents()
  resetMockTicketTiers()
})

test('listEventTicketTiers returns tiers ordered by price for the scoped event', async () => {
  const tiers = await listEventTicketTiers(
    OWNER_ID,
    NAIROBI_ORG_ID,
    SOUND_NIGHT_EVENT_ID,
    { delayMs: 0 },
  )

  assert.deepEqual(
    tiers.map((tier) => tier.tierId),
    [
      'tier-sound-night-early-bird',
      'tier-sound-night-standard',
      'tier-sound-night-vip',
    ],
  )
  assert.ok(
    tiers.every(
      (tier) =>
        tier.eventId === SOUND_NIGHT_EVENT_ID &&
        tier.organizationId === NAIROBI_ORG_ID &&
        tier.currency === MOCK_TICKET_CURRENCY,
    ),
  )
})

test('listEventTicketTiers enforces organization and event scope', async () => {
  await assert.rejects(
    listEventTicketTiers(
      ATTENDEE_ID,
      NAIROBI_ORG_ID,
      SOUND_NIGHT_EVENT_ID,
      { delayMs: 0 },
    ),
    (error) => {
      assert.ok(error instanceof TicketTierServiceError)
      assert.equal(error.code, 'organization_access_revoked')
      assert.equal(error.status, 403)
      return true
    },
  )

  await assert.rejects(
    listEventTicketTiers(
      OWNER_ID,
      COAST_ORG_ID,
      SOUND_NIGHT_EVENT_ID,
      { delayMs: 0 },
    ),
    (error) => {
      assert.ok(error instanceof TicketTierServiceError)
      assert.equal(error.code, 'event_not_found')
      assert.equal(error.status, 404)
      return true
    },
  )
})

test('managers can list and create ticket categories for their organization', async () => {
  const tiers = await listEventTicketTiers(
    MANAGER_ID,
    NAIROBI_ORG_ID,
    ROOFTOP_EVENT_ID,
    { delayMs: 0 },
  )
  assert.equal(tiers.length, 2)

  const created = await createEventTicketTier(
    MANAGER_ID,
    NAIROBI_ORG_ID,
    ROOFTOP_EVENT_ID,
    buildTicketTierPayload(VALID_FORM_VALUES),
    { delayMs: 0 },
  )

  assert.equal(created.name, 'Backstage Pass')
  assert.equal(created.heldQuantity, 0)
  assert.equal(created.soldQuantity, 0)
})

test('creating a ticket category trims fields, starts with no holds or sales, and appears in the list', async () => {
  const created = await createEventTicketTier(
    OWNER_ID,
    NAIROBI_ORG_ID,
    SOUND_NIGHT_EVENT_ID,
    buildTicketTierPayload(VALID_FORM_VALUES),
    { delayMs: 0 },
  )

  assert.deepEqual(
    {
      tierId: created.tierId,
      eventId: created.eventId,
      organizationId: created.organizationId,
      name: created.name,
      priceMinor: created.priceMinor,
      totalQuantity: created.totalQuantity,
      heldQuantity: created.heldQuantity,
      soldQuantity: created.soldQuantity,
      currency: created.currency,
      saleStartsAt: created.saleStartsAt,
      saleEndsAt: created.saleEndsAt,
    },
    {
      tierId: 'tier-mock-6',
      eventId: SOUND_NIGHT_EVENT_ID,
      organizationId: NAIROBI_ORG_ID,
      name: 'Backstage Pass',
      priceMinor: 320050,
      totalQuantity: 75,
      heldQuantity: 0,
      soldQuantity: 0,
      currency: MOCK_TICKET_CURRENCY,
      saleStartsAt: new Date(VALID_FORM_VALUES.saleStartsAt).toISOString(),
      saleEndsAt: new Date(VALID_FORM_VALUES.saleEndsAt).toISOString(),
    },
  )

  const tiers = await listEventTicketTiers(
    OWNER_ID,
    NAIROBI_ORG_ID,
    SOUND_NIGHT_EVENT_ID,
    { delayMs: 0 },
  )
  assert.deepEqual(
    tiers.find((tier) => tier.tierId === created.tierId),
    created,
  )
})

test('creating a ticket category returns field validation errors without saving', async () => {
  await assert.rejects(
    createEventTicketTier(
      OWNER_ID,
      NAIROBI_ORG_ID,
      SOUND_NIGHT_EVENT_ID,
      {
        name: '',
        priceMinor: -1,
        totalQuantity: 0,
        saleStartsAt: 'bad',
        saleEndsAt: 'bad',
      },
      { delayMs: 0 },
    ),
    (error) => {
      assert.ok(error instanceof TicketTierServiceError)
      assert.equal(error.code, 'validation_error')
      assert.equal(error.status, 422)
      assert.equal(error.fieldErrors.name, 'Enter a ticket category name.')
      assert.match(error.fieldErrors.priceMinor, /minor units/)
      assert.equal(
        error.fieldErrors.saleStartsAt,
        'Enter a valid sale start date and time.',
      )
      return true
    },
  )

  const tiers = await listEventTicketTiers(
    OWNER_ID,
    NAIROBI_ORG_ID,
    SOUND_NIGHT_EVENT_ID,
    { delayMs: 0 },
  )
  assert.equal(tiers.length, 3)
})

test('updating a ticket category preserves inventory counters and appears consistently in the list', async () => {
  const updated = await updateEventTicketTier(
    OWNER_ID,
    NAIROBI_ORG_ID,
    SOUND_NIGHT_EVENT_ID,
    'tier-sound-night-early-bird',
    {
      ...buildTicketTierPayload(VALID_FORM_VALUES),
      totalQuantity: 200,
    },
    { delayMs: 0 },
  )

  assert.equal(updated.tierId, 'tier-sound-night-early-bird')
  assert.equal(updated.name, 'Backstage Pass')
  assert.equal(updated.priceMinor, 320050)
  assert.equal(updated.totalQuantity, 200)
  assert.equal(updated.heldQuantity, 12)
  assert.equal(updated.soldQuantity, 80)
  assert.equal(updated.currency, MOCK_TICKET_CURRENCY)

  const tiers = await listEventTicketTiers(
    OWNER_ID,
    NAIROBI_ORG_ID,
    SOUND_NIGHT_EVENT_ID,
    { delayMs: 0 },
  )
  assert.deepEqual(
    tiers.find((tier) => tier.tierId === updated.tierId),
    updated,
  )
})

test('updating total capacity below held and sold tickets is rejected with a conflict', async () => {
  setMockTicketTierInventory('tier-sound-night-early-bird', {
    heldQuantity: 12,
    soldQuantity: 80,
  })

  await assert.rejects(
    updateEventTicketTier(
      OWNER_ID,
      NAIROBI_ORG_ID,
      SOUND_NIGHT_EVENT_ID,
      'tier-sound-night-early-bird',
      {
        ...buildTicketTierPayload(VALID_FORM_VALUES),
        totalQuantity: 91,
      },
      { delayMs: 0 },
    ),
    (error) => {
      assert.ok(error instanceof TicketTierServiceError)
      assert.equal(error.code, 'tier_capacity_conflict')
      assert.equal(error.status, 409)
      assert.match(
        error.fieldErrors.totalQuantity,
        /92 held and sold tickets/,
      )
      return true
    },
  )

  const tiers = await listEventTicketTiers(
    OWNER_ID,
    NAIROBI_ORG_ID,
    SOUND_NIGHT_EVENT_ID,
    { delayMs: 0 },
  )
  const unchanged = tiers.find(
    (tier) => tier.tierId === 'tier-sound-night-early-bird',
  )
  assert.equal(unchanged.totalQuantity, 150)
  assert.equal(unchanged.name, 'Early Bird')
})

test('ticket category updates reject missing tiers and tiers from another event', async () => {
  await assert.rejects(
    updateEventTicketTier(
      OWNER_ID,
      NAIROBI_ORG_ID,
      SOUND_NIGHT_EVENT_ID,
      'tier-rooftop-general',
      buildTicketTierPayload(VALID_FORM_VALUES),
      { delayMs: 0 },
    ),
    (error) => {
      assert.ok(error instanceof TicketTierServiceError)
      assert.equal(error.code, 'ticket_tier_not_found')
      assert.equal(error.status, 404)
      return true
    },
  )
})

test('ticket category mutations are rejected for cancelled and completed events', async () => {
  await assert.rejects(
    createEventTicketTier(
      OWNER_ID,
      NAIROBI_ORG_ID,
      CANCELLED_EVENT_ID,
      buildTicketTierPayload(VALID_FORM_VALUES),
      { delayMs: 0 },
    ),
    (error) => {
      assert.ok(error instanceof TicketTierServiceError)
      assert.equal(error.code, 'event_not_editable')
      assert.equal(error.status, 409)
      return true
    },
  )

  setMockEventStatus(ROOFTOP_EVENT_ID, EVENT_STATUS.COMPLETED)
  await assert.rejects(
    updateEventTicketTier(
      MANAGER_ID,
      NAIROBI_ORG_ID,
      ROOFTOP_EVENT_ID,
      'tier-rooftop-general',
      buildTicketTierPayload(VALID_FORM_VALUES),
      { delayMs: 0 },
    ),
    (error) => {
      assert.ok(error instanceof TicketTierServiceError)
      assert.equal(error.code, 'event_not_editable')
      assert.equal(error.status, 409)
      return true
    },
  )
})
