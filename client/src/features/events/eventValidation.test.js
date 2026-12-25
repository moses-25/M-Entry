import test from 'node:test'
import assert from 'node:assert/strict'
import {
  EVENT_FIELD_LIMITS,
  buildEventPayload,
  toDateTimeLocalValue,
  validateEventForm,
  validateEventPayload,
} from './eventValidation.js'

test('validateEventForm reports required event fields', () => {
  const errors = validateEventForm({})

  assert.equal(errors.title, 'Enter an event title.')
  assert.equal(errors.venueName, 'Enter a venue name.')
  assert.equal(errors.venueAddress, 'Enter a venue address.')
  assert.equal(errors.startsAt, 'Enter a valid start date and time.')
  assert.equal(errors.endsAt, 'Enter a valid end date and time.')
  assert.equal(errors.description, undefined)
})

test('validateEventForm enforces field length limits', () => {
  const errors = validateEventForm({
    title: 'a'.repeat(EVENT_FIELD_LIMITS.title + 1),
    description: 'b'.repeat(EVENT_FIELD_LIMITS.description + 1),
    venueName: 'c'.repeat(EVENT_FIELD_LIMITS.venueName + 1),
    venueAddress: 'd'.repeat(EVENT_FIELD_LIMITS.venueAddress + 1),
    startsAt: '2027-03-20T18:00',
    endsAt: '2027-03-20T20:00',
  })

  assert.match(errors.title, /160 characters or fewer/)
  assert.match(errors.description, /2000 characters or fewer/)
  assert.match(errors.venueName, /160 characters or fewer/)
  assert.match(errors.venueAddress, /255 characters or fewer/)
})

test('validateEventForm requires the end time to follow the start time', () => {
  const sameTimeErrors = validateEventForm({
    title: 'Sound Night',
    venueName: 'The Alchemist',
    venueAddress: 'Nairobi',
    startsAt: '2027-03-20T18:00',
    endsAt: '2027-03-20T18:00',
  })
  const earlierErrors = validateEventForm({
    title: 'Sound Night',
    venueName: 'The Alchemist',
    venueAddress: 'Nairobi',
    startsAt: '2027-03-20T18:00',
    endsAt: '2027-03-20T17:00',
  })

  assert.match(sameTimeErrors.endsAt, /must be after/)
  assert.match(earlierErrors.endsAt, /must be after/)
})

test('validateEventForm accepts complete valid form values', () => {
  assert.deepEqual(
    validateEventForm({
      title: 'Sound Night',
      description: 'Live music',
      venueName: 'The Alchemist',
      venueAddress: 'Nairobi',
      startsAt: '2027-03-20T18:00',
      endsAt: '2027-03-20T21:00',
    }),
    {},
  )
})

test('buildEventPayload trims text and normalizes dates to ISO strings', () => {
  const payload = buildEventPayload({
    title: '  Sound Night  ',
    description: '  Live music  ',
    venueName: '  The Alchemist ',
    venueAddress: ' Nairobi ',
    startsAt: '2027-03-20T18:00',
    endsAt: '2027-03-20T21:00',
  })

  assert.deepEqual(payload, {
    title: 'Sound Night',
    description: 'Live music',
    venueName: 'The Alchemist',
    venueAddress: 'Nairobi',
    startsAt: new Date('2027-03-20T18:00').toISOString(),
    endsAt: new Date('2027-03-20T21:00').toISOString(),
  })
})

test('validateEventPayload rejects invalid ISO-style date values', () => {
  const errors = validateEventPayload({
    title: 'Sound Night',
    description: '',
    venueName: 'The Alchemist',
    venueAddress: 'Nairobi',
    startsAt: 'not-a-date',
    endsAt: '',
  })

  assert.equal(errors.startsAt, 'Enter a valid start date and time.')
  assert.equal(errors.endsAt, 'Enter a valid end date and time.')
})

test('toDateTimeLocalValue round-trips an event timestamp', () => {
  const isoValue = '2027-03-20T18:00:00.000Z'
  const localValue = toDateTimeLocalValue(isoValue)

  assert.match(localValue, /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/)
  assert.equal(
    new Date(localValue).toISOString(),
    isoValue,
  )
})
