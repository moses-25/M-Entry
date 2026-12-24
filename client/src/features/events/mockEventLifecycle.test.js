import test from 'node:test'
import assert from 'node:assert/strict'
import {
  EVENT_STATUS,
  EventServiceError,
  cancelOrganizationEvent,
  completeOrganizationEvent,
  getOrganizationEvent,
  listOrganizationEvents,
  publishOrganizationEvent,
  resetMockEvents,
  unpublishOrganizationEvent,
  updateOrganizationEvent,
} from './mockEvents.js'
import { buildEventPayload } from './eventValidation.js'

const OWNER_ID = 'mock-user-2'
const MANAGER_ID = 'mock-user-3'
const ATTENDEE_ID = 'mock-user-1'
const NAIROBI_ORG_ID = 'org-nairobi-live'
const COAST_ORG_ID = 'org-coast-culture'
const DRAFT_EVENT_ID = 'evt-nairobi-sound-night'
const PUBLISHED_EVENT_ID = 'evt-rooftop-sessions'
const CANCELLED_EVENT_ID = 'evt-lamu-heritage-concert'

const VALID_FORM_VALUES = {
  title: 'Updated Event',
  description: 'Updated description',
  venueName: 'Updated Venue',
  venueAddress: 'Updated Address',
  startsAt: '2027-06-12T15:00',
  endsAt: '2027-06-12T19:00',
}

test.beforeEach(() => {
  resetMockEvents()
})

test('publishing a draft event updates the scoped detail and list', async () => {
  const published = await publishOrganizationEvent(
    OWNER_ID,
    NAIROBI_ORG_ID,
    DRAFT_EVENT_ID,
    { delayMs: 0 },
  )

  assert.equal(published.status, EVENT_STATUS.PUBLISHED)
  const detail = await getOrganizationEvent(
    OWNER_ID,
    NAIROBI_ORG_ID,
    DRAFT_EVENT_ID,
    { delayMs: 0 },
  )
  const events = await listOrganizationEvents(OWNER_ID, NAIROBI_ORG_ID, {
    delayMs: 0,
  })

  assert.deepEqual(detail, published)
  assert.deepEqual(
    events.find((event) => event.eventId === DRAFT_EVENT_ID),
    published,
  )
})

test('unpublishing a published event returns it to draft', async () => {
  const unpublished = await unpublishOrganizationEvent(
    MANAGER_ID,
    NAIROBI_ORG_ID,
    PUBLISHED_EVENT_ID,
    { delayMs: 0 },
  )

  assert.equal(unpublished.status, EVENT_STATUS.DRAFT)
  const detail = await getOrganizationEvent(
    MANAGER_ID,
    NAIROBI_ORG_ID,
    PUBLISHED_EVENT_ID,
    { delayMs: 0 },
  )
  assert.deepEqual(detail, unpublished)
})

test('draft and published events can be cancelled', async () => {
  const cancelledDraft = await cancelOrganizationEvent(
    OWNER_ID,
    NAIROBI_ORG_ID,
    DRAFT_EVENT_ID,
    { delayMs: 0 },
  )
  const cancelledPublished = await cancelOrganizationEvent(
    OWNER_ID,
    NAIROBI_ORG_ID,
    PUBLISHED_EVENT_ID,
    { delayMs: 0 },
  )

  assert.equal(cancelledDraft.status, EVENT_STATUS.CANCELLED)
  assert.equal(cancelledPublished.status, EVENT_STATUS.CANCELLED)
})

test('published events can be completed', async () => {
  const completed = await completeOrganizationEvent(
    OWNER_ID,
    NAIROBI_ORG_ID,
    PUBLISHED_EVENT_ID,
    { delayMs: 0 },
  )

  assert.equal(completed.status, EVENT_STATUS.COMPLETED)
})

test('invalid transitions fail with a conflict and leave status unchanged', async () => {
  const invalidTransitions = [
    [unpublishOrganizationEvent, DRAFT_EVENT_ID],
    [completeOrganizationEvent, DRAFT_EVENT_ID],
    [publishOrganizationEvent, PUBLISHED_EVENT_ID],
    [publishOrganizationEvent, CANCELLED_EVENT_ID],
    [cancelOrganizationEvent, CANCELLED_EVENT_ID],
    [unpublishOrganizationEvent, CANCELLED_EVENT_ID],
  ]

  for (const [action, eventId] of invalidTransitions) {
    await assert.rejects(
      action(OWNER_ID, NAIROBI_ORG_ID, eventId, { delayMs: 0 }),
      (error) => {
        assert.ok(error instanceof EventServiceError)
        assert.equal(error.code, 'invalid_event_transition')
        assert.equal(error.status, 409)
        return true
      },
    )
  }

  const detail = await getOrganizationEvent(
    OWNER_ID,
    NAIROBI_ORG_ID,
    DRAFT_EVENT_ID,
    { delayMs: 0 },
  )
  assert.equal(detail.status, EVENT_STATUS.DRAFT)
})

test('cancelled and completed events reject further lifecycle actions', async () => {
  await cancelOrganizationEvent(OWNER_ID, NAIROBI_ORG_ID, DRAFT_EVENT_ID, {
    delayMs: 0,
  })
  await completeOrganizationEvent(
    OWNER_ID,
    NAIROBI_ORG_ID,
    PUBLISHED_EVENT_ID,
    { delayMs: 0 },
  )

  const actions = [
    publishOrganizationEvent,
    unpublishOrganizationEvent,
    completeOrganizationEvent,
    cancelOrganizationEvent,
  ]
  for (const eventId of [DRAFT_EVENT_ID, PUBLISHED_EVENT_ID]) {
    for (const action of actions) {
      await assert.rejects(
        action(OWNER_ID, NAIROBI_ORG_ID, eventId, {
          delayMs: 0,
        }),
        (error) => {
          assert.ok(error instanceof EventServiceError)
          assert.equal(error.code, 'invalid_event_transition')
          assert.equal(error.status, 409)
          return true
        },
      )
    }
  }
})

test('lifecycle actions require active organization membership and scoped events', async () => {
  await assert.rejects(
    publishOrganizationEvent(ATTENDEE_ID, NAIROBI_ORG_ID, DRAFT_EVENT_ID, {
      delayMs: 0,
    }),
    (error) => {
      assert.ok(error instanceof EventServiceError)
      assert.equal(error.code, 'organization_access_revoked')
      assert.equal(error.status, 403)
      return true
    },
  )

  await assert.rejects(
    publishOrganizationEvent(OWNER_ID, COAST_ORG_ID, DRAFT_EVENT_ID, {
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

test('cancelling an event through the lifecycle blocks later edits', async () => {
  await cancelOrganizationEvent(OWNER_ID, NAIROBI_ORG_ID, DRAFT_EVENT_ID, {
    delayMs: 0,
  })

  await assert.rejects(
    updateOrganizationEvent(
      OWNER_ID,
      NAIROBI_ORG_ID,
      DRAFT_EVENT_ID,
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
