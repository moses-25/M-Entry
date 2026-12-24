import test from 'node:test'
import assert from 'node:assert/strict'
import { buildEventPayload } from './eventValidation.js'
import {
  EVENT_STATUS,
  EventServiceError,
  createOrganizationEvent,
  getOrganizationEvent,
  listOrganizationEvents,
  resetMockEvents,
  setMockEventStatus,
  updateOrganizationEvent,
} from './mockEvents.js'

const OWNER_ID = 'mock-user-2'
const MANAGER_ID = 'mock-user-3'
const ATTENDEE_ID = 'mock-user-1'
const NAIROBI_ORG_ID = 'org-nairobi-live'
const COAST_ORG_ID = 'org-coast-culture'

const VALID_FORM_VALUES = {
  title: '  Acoustic Sundowner  ',
  description: '  Intimate acoustic performances at sunset.  ',
  venueName: '  Karura Forest  ',
  venueAddress: '  Limuru Road, Nairobi  ',
  startsAt: '2027-06-12T15:00',
  endsAt: '2027-06-12T19:00',
}

test.beforeEach(() => {
  resetMockEvents()
})

test('listOrganizationEvents returns organization-scoped events in start order', async () => {
  const events = await listOrganizationEvents(OWNER_ID, NAIROBI_ORG_ID, {
    delayMs: 0,
  })

  assert.equal(events.length, 3)
  assert.deepEqual(
    events.map((event) => event.eventId),
    [
      'evt-nairobi-sound-night',
      'evt-rooftop-sessions',
      'evt-lamu-heritage-concert',
    ],
  )
  assert.ok(events.every((event) => event.organizationId === NAIROBI_ORG_ID))
  assert.deepEqual(
    await listOrganizationEvents(OWNER_ID, COAST_ORG_ID, { delayMs: 0 }),
    [],
  )
})

test('listOrganizationEvents requires active organization membership', async () => {
  await assert.rejects(
    listOrganizationEvents(ATTENDEE_ID, NAIROBI_ORG_ID, { delayMs: 0 }),
    (error) => {
      assert.ok(error instanceof EventServiceError)
      assert.equal(error.code, 'organization_access_revoked')
      assert.equal(error.status, 403)
      return true
    },
  )
})

test('managers can access events in their active organization', async () => {
  const events = await listOrganizationEvents(MANAGER_ID, NAIROBI_ORG_ID, {
    delayMs: 0,
  })
  const event = await getOrganizationEvent(
    MANAGER_ID,
    NAIROBI_ORG_ID,
    'evt-rooftop-sessions',
    { delayMs: 0 },
  )

  assert.equal(events.length, 3)
  assert.equal(event.title, 'Rooftop Sessions')
})

test('getOrganizationEvent enforces organization scope and not-found handling', async () => {
  const event = await getOrganizationEvent(
    OWNER_ID,
    NAIROBI_ORG_ID,
    'evt-nairobi-sound-night',
    { delayMs: 0 },
  )
  assert.equal(event.title, 'Nairobi Sound Night')

  await assert.rejects(
    getOrganizationEvent(OWNER_ID, COAST_ORG_ID, event.eventId, {
      delayMs: 0,
    }),
    (error) => {
      assert.ok(error instanceof EventServiceError)
      assert.equal(error.code, 'event_not_found')
      assert.equal(error.status, 404)
      return true
    },
  )
})

test('creating an event stores a trimmed draft and exposes it in list and detail', async () => {
  const created = await createOrganizationEvent(
    OWNER_ID,
    NAIROBI_ORG_ID,
    buildEventPayload(VALID_FORM_VALUES),
    { delayMs: 0 },
  )

  assert.equal(created.eventId, 'evt-mock-4')
  assert.equal(created.organizationId, NAIROBI_ORG_ID)
  assert.equal(created.title, 'Acoustic Sundowner')
  assert.equal(created.description, 'Intimate acoustic performances at sunset.')
  assert.equal(created.venueName, 'Karura Forest')
  assert.equal(created.venueAddress, 'Limuru Road, Nairobi')
  assert.equal(created.status, EVENT_STATUS.DRAFT)
  assert.equal(
    created.startsAt,
    new Date(VALID_FORM_VALUES.startsAt).toISOString(),
  )

  const events = await listOrganizationEvents(OWNER_ID, NAIROBI_ORG_ID, {
    delayMs: 0,
  })
  const detail = await getOrganizationEvent(
    OWNER_ID,
    NAIROBI_ORG_ID,
    created.eventId,
    { delayMs: 0 },
  )

  assert.ok(events.some((event) => event.eventId === created.eventId))
  assert.deepEqual(detail, created)
})

test('creating an event returns server-style field validation errors', async () => {
  await assert.rejects(
    createOrganizationEvent(
      OWNER_ID,
      NAIROBI_ORG_ID,
      {
        title: ' ',
        description: '',
        venueName: 'Venue',
        venueAddress: 'Nairobi',
        startsAt: '2027-06-12T19:00',
        endsAt: '2027-06-12T15:00',
      },
      { delayMs: 0 },
    ),
    (error) => {
      assert.ok(error instanceof EventServiceError)
      assert.equal(error.code, 'validation_error')
      assert.equal(error.status, 422)
      assert.equal(error.fieldErrors.title, 'Enter an event title.')
      assert.match(error.fieldErrors.endsAt, /must be after/)
      return true
    },
  )

  const events = await listOrganizationEvents(OWNER_ID, NAIROBI_ORG_ID, {
    delayMs: 0,
  })
  assert.equal(events.length, 3)
})

test('updating an event preserves identity and status while list and detail agree', async () => {
  const payload = buildEventPayload({
    ...VALID_FORM_VALUES,
    title: 'Updated Rooftop Sessions',
  })
  const updated = await updateOrganizationEvent(
    OWNER_ID,
    NAIROBI_ORG_ID,
    'evt-rooftop-sessions',
    payload,
    { delayMs: 0 },
  )

  assert.equal(updated.eventId, 'evt-rooftop-sessions')
  assert.equal(updated.status, EVENT_STATUS.PUBLISHED)
  assert.equal(updated.title, 'Updated Rooftop Sessions')

  const events = await listOrganizationEvents(OWNER_ID, NAIROBI_ORG_ID, {
    delayMs: 0,
  })
  const detail = await getOrganizationEvent(
    OWNER_ID,
    NAIROBI_ORG_ID,
    'evt-rooftop-sessions',
    { delayMs: 0 },
  )

  assert.deepEqual(
    events.find((event) => event.eventId === updated.eventId),
    updated,
  )
  assert.deepEqual(detail, updated)
})

test('cancelled and completed events cannot be edited', async () => {
  setMockEventStatus('evt-rooftop-sessions', EVENT_STATUS.COMPLETED)

  await assert.rejects(
    updateOrganizationEvent(
      OWNER_ID,
      NAIROBI_ORG_ID,
      'evt-rooftop-sessions',
      buildEventPayload(VALID_FORM_VALUES),
      { delayMs: 0 },
    ),
    (error) => {
      assert.ok(error instanceof EventServiceError)
      assert.equal(error.code, 'event_not_editable')
      assert.equal(error.status, 409)
      return true
    },
  )
})

test('updates are scoped to the requested organization', async () => {
  await assert.rejects(
    updateOrganizationEvent(
      OWNER_ID,
      COAST_ORG_ID,
      'evt-rooftop-sessions',
      buildEventPayload(VALID_FORM_VALUES),
      { delayMs: 0 },
    ),
    (error) => {
      assert.ok(error instanceof EventServiceError)
      assert.equal(error.code, 'event_not_found')
      assert.equal(error.status, 404)
      return true
    },
  )
})
