import test from 'node:test'
import assert from 'node:assert/strict'
import {
  cancelOrganizationEvent,
  publishOrganizationEvent,
  resetMockEvents,
} from '../events/mockEvents.js'
import {
  PublicEventServiceError,
  getPublicEvent,
  listPublicEvents,
} from './mockPublicEvents.js'

const OWNER_ID = 'mock-user-2'
const NAIROBI_ORG_ID = 'org-nairobi-live'
const DRAFT_EVENT_ID = 'evt-nairobi-sound-night'
const PUBLISHED_EVENT_ID = 'evt-rooftop-sessions'
const CANCELLED_EVENT_ID = 'evt-lamu-heritage-concert'

test.beforeEach(() => {
  resetMockEvents()
})

test('public discovery returns only published events with public fields', async () => {
  const events = await listPublicEvents({ delayMs: 0 })

  assert.equal(events.length, 1)
  assert.deepEqual(events[0], {
    eventId: PUBLISHED_EVENT_ID,
    title: 'Rooftop Sessions',
    description:
      'An evening of acoustic sets and skyline views above the city.',
    venueName: 'Sarova Panafric Rooftop',
    venueAddress: 'Kenyatta Avenue, Nairobi',
    startsAt: '2027-05-15T16:00:00.000Z',
    endsAt: '2027-05-15T21:00:00.000Z',
  })
  assert.equal('organizationId' in events[0], false)
  assert.equal('status' in events[0], false)
})

test('newly published events appear in chronological order', async () => {
  await publishOrganizationEvent(OWNER_ID, NAIROBI_ORG_ID, DRAFT_EVENT_ID, {
    delayMs: 0,
  })

  const events = await listPublicEvents({ delayMs: 0 })
  assert.deepEqual(
    events.map((event) => event.eventId),
    [DRAFT_EVENT_ID, PUBLISHED_EVENT_ID],
  )
})

test('unpublished or cancelled events disappear from public discovery', async () => {
  await cancelOrganizationEvent(OWNER_ID, NAIROBI_ORG_ID, PUBLISHED_EVENT_ID, {
    delayMs: 0,
  })

  assert.deepEqual(await listPublicEvents({ delayMs: 0 }), [])
})

test('public detail returns a published event', async () => {
  const event = await getPublicEvent(PUBLISHED_EVENT_ID, { delayMs: 0 })

  assert.equal(event.title, 'Rooftop Sessions')
  assert.equal(event.venueName, 'Sarova Panafric Rooftop')
})

test('draft, cancelled, and unknown events are unavailable publicly', async () => {
  for (const eventId of [
    DRAFT_EVENT_ID,
    CANCELLED_EVENT_ID,
    'evt-does-not-exist',
  ]) {
    await assert.rejects(
      getPublicEvent(eventId, { delayMs: 0 }),
      (error) => {
        assert.ok(error instanceof PublicEventServiceError)
        assert.equal(error.code, 'public_event_not_found')
        assert.equal(error.status, 404)
        return true
      },
    )
  }
})

test('public event views cannot mutate shared event state', async () => {
  const first = await getPublicEvent(PUBLISHED_EVENT_ID, { delayMs: 0 })
  first.title = 'Changed locally'

  const second = await getPublicEvent(PUBLISHED_EVENT_ID, { delayMs: 0 })
  assert.equal(second.title, 'Rooftop Sessions')
})
