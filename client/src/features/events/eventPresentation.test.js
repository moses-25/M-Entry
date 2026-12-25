import test from 'node:test'
import assert from 'node:assert/strict'
import {
  EVENT_STATUS,
} from './mockEvents.js'
import {
  canEditEvent,
  formatEventDateTime,
  formatEventDateRange,
  getEventStatusBadgeVariant,
  getEventStatusLabel,
} from './eventPresentation.js'

test('event presentation maps each lifecycle status to a label and badge variant', () => {
  assert.equal(getEventStatusLabel(EVENT_STATUS.DRAFT), 'Draft')
  assert.equal(getEventStatusLabel(EVENT_STATUS.PUBLISHED), 'Published')
  assert.equal(getEventStatusLabel(EVENT_STATUS.CANCELLED), 'Cancelled')
  assert.equal(getEventStatusLabel(EVENT_STATUS.COMPLETED), 'Completed')

  assert.equal(getEventStatusBadgeVariant(EVENT_STATUS.DRAFT), 'default')
  assert.equal(getEventStatusBadgeVariant(EVENT_STATUS.PUBLISHED), 'lime')
  assert.equal(getEventStatusBadgeVariant(EVENT_STATUS.CANCELLED), 'danger')
  assert.equal(getEventStatusBadgeVariant(EVENT_STATUS.COMPLETED), 'cobalt')
})

test('draft and published events are editable while cancelled and completed events are read-only', () => {
  assert.equal(canEditEvent({ status: EVENT_STATUS.DRAFT }), true)
  assert.equal(canEditEvent({ status: EVENT_STATUS.PUBLISHED }), true)
  assert.equal(canEditEvent({ status: EVENT_STATUS.CANCELLED }), false)
  assert.equal(canEditEvent({ status: EVENT_STATUS.COMPLETED }), false)
  assert.equal(canEditEvent(null), false)
})

test('event date formatting falls back safely for invalid values', () => {
  assert.equal(formatEventDateTime('not-a-date'), 'Date not set')
  assert.equal(formatEventDateTime(undefined), 'Date not set')
  assert.equal(
    formatEventDateRange({ startsAt: 'bad', endsAt: 'also-bad' }),
    'Date not set – Date not set',
  )
})

test('valid event timestamps produce a readable date range', () => {
  const range = formatEventDateRange({
    startsAt: '2027-03-20T18:00:00.000Z',
    endsAt: '2027-03-20T23:00:00.000Z',
  })

  assert.match(range, /2027/)
  assert.match(range, /–/)
})
