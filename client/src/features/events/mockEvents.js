import {
  OrganizationServiceError,
  getMyOrganization,
} from '../organizations/mockOrganizations.js'
import { validateEventPayload } from './eventValidation.js'
import {
  EVENT_ACTION,
  EVENT_STATUS,
  getEventActionTarget,
} from './eventLifecycle.js'

export { EVENT_STATUS } from './eventLifecycle.js'

const DEFAULT_DELAY_MS = 250

const EDITABLE_STATUSES = new Set([
  EVENT_STATUS.DRAFT,
  EVENT_STATUS.PUBLISHED,
])

const INITIAL_EVENTS = [
  {
    eventId: 'evt-nairobi-sound-night',
    organizationId: 'org-nairobi-live',
    title: 'Nairobi Sound Night',
    description:
      'A live showcase of Nairobi bands, DJs, and spoken-word artists.',
    venueName: 'The Alchemist Bar',
    venueAddress: 'Parklands, Nairobi',
    startsAt: '2027-03-20T18:00:00.000Z',
    endsAt: '2027-03-20T23:00:00.000Z',
    status: EVENT_STATUS.DRAFT,
    createdAt: '2026-12-01T09:00:00.000Z',
    updatedAt: '2026-12-18T14:30:00.000Z',
  },
  {
    eventId: 'evt-rooftop-sessions',
    organizationId: 'org-nairobi-live',
    title: 'Rooftop Sessions',
    description:
      'An evening of acoustic sets and skyline views above the city.',
    venueName: 'Sarova Panafric Rooftop',
    venueAddress: 'Kenyatta Avenue, Nairobi',
    startsAt: '2027-05-15T16:00:00.000Z',
    endsAt: '2027-05-15T21:00:00.000Z',
    status: EVENT_STATUS.PUBLISHED,
    createdAt: '2026-12-05T10:15:00.000Z',
    updatedAt: '2026-12-20T08:45:00.000Z',
  },
  {
    eventId: 'evt-lamu-heritage-concert',
    organizationId: 'org-nairobi-live',
    title: 'Lamu Heritage Concert',
    description:
      'A collaborative concert celebrating coastal music traditions.',
    venueName: 'Lamu Waterfront',
    venueAddress: 'Lamu Old Town, Lamu',
    startsAt: '2027-08-07T15:00:00.000Z',
    endsAt: '2027-08-07T20:00:00.000Z',
    status: EVENT_STATUS.CANCELLED,
    createdAt: '2026-11-20T12:00:00.000Z',
    updatedAt: '2026-12-10T16:20:00.000Z',
  },
]

let events = []
let nextEventNumber = 4

function resetState() {
  events = INITIAL_EVENTS.map((event) => ({ ...event }))
  nextEventNumber = 4
}

resetState()

export function resetMockEvents() {
  resetState()
}

export function getMockEventRecords() {
  return events.map((event) => ({ ...event }))
}

export class EventServiceError extends Error {
  constructor(message, options = {}) {
    super(message)
    this.name = 'EventServiceError'
    this.code = options.code ?? 'event_error'
    this.status = options.status ?? null
    this.fieldErrors = options.fieldErrors ?? {}
  }
}

function wait(delayMs) {
  return new Promise((resolve) => {
    setTimeout(resolve, delayMs)
  })
}

function toEventView(event) {
  return { ...event }
}

async function requireOrganizationAccess(userId, organizationId) {
  try {
    return await getMyOrganization(userId, organizationId, { delayMs: 0 })
  } catch (error) {
    if (error instanceof OrganizationServiceError) {
      throw new EventServiceError(error.message, {
        code: error.code,
        status: error.status,
      })
    }
    throw error
  }
}

function findOrganizationEvent(organizationId, eventId) {
  return events.find(
    (event) =>
      event.organizationId === organizationId && event.eventId === eventId,
  )
}

function assertValidPayload(payload) {
  const fieldErrors = validateEventPayload(payload)
  if (Object.keys(fieldErrors).length > 0) {
    throw new EventServiceError(
      'Please correct the highlighted event details and try again.',
      {
        code: 'validation_error',
        status: 422,
        fieldErrors,
      },
    )
  }
}

export async function listOrganizationEvents(
  userId,
  organizationId,
  options = {},
) {
  const delayMs = options.delayMs ?? DEFAULT_DELAY_MS
  await wait(delayMs)
  await requireOrganizationAccess(userId, organizationId)

  return events
    .filter((event) => event.organizationId === organizationId)
    .sort((first, second) => Date.parse(first.startsAt) - Date.parse(second.startsAt))
    .map(toEventView)
}

export async function getOrganizationEvent(
  userId,
  organizationId,
  eventId,
  options = {},
) {
  const delayMs = options.delayMs ?? DEFAULT_DELAY_MS
  await wait(delayMs)
  await requireOrganizationAccess(userId, organizationId)

  const event = findOrganizationEvent(organizationId, eventId)
  if (!event) {
    throw new EventServiceError('Event not found for this organization.', {
      code: 'event_not_found',
      status: 404,
    })
  }
  return toEventView(event)
}

export async function createOrganizationEvent(
  userId,
  organizationId,
  payload = {},
  options = {},
) {
  const delayMs = options.delayMs ?? DEFAULT_DELAY_MS
  await wait(delayMs)
  await requireOrganizationAccess(userId, organizationId)
  assertValidPayload(payload)

  const timestamp = new Date().toISOString()
  const event = {
    eventId: `evt-mock-${nextEventNumber}`,
    organizationId,
    title: payload.title.trim(),
    description: payload.description.trim(),
    venueName: payload.venueName.trim(),
    venueAddress: payload.venueAddress.trim(),
    startsAt: payload.startsAt,
    endsAt: payload.endsAt,
    status: EVENT_STATUS.DRAFT,
    createdAt: timestamp,
    updatedAt: timestamp,
  }
  nextEventNumber += 1
  events.push(event)
  return toEventView(event)
}

export async function updateOrganizationEvent(
  userId,
  organizationId,
  eventId,
  payload = {},
  options = {},
) {
  const delayMs = options.delayMs ?? DEFAULT_DELAY_MS
  await wait(delayMs)
  await requireOrganizationAccess(userId, organizationId)

  const event = findOrganizationEvent(organizationId, eventId)
  if (!event) {
    throw new EventServiceError('Event not found for this organization.', {
      code: 'event_not_found',
      status: 404,
    })
  }
  if (!EDITABLE_STATUSES.has(event.status)) {
    throw new EventServiceError(
      'This event can no longer be edited in its current status.',
      {
        code: 'event_not_editable',
        status: 409,
      },
    )
  }
  assertValidPayload(payload)

  event.title = payload.title.trim()
  event.description = payload.description.trim()
  event.venueName = payload.venueName.trim()
  event.venueAddress = payload.venueAddress.trim()
  event.startsAt = payload.startsAt
  event.endsAt = payload.endsAt
  event.updatedAt = new Date().toISOString()
  return toEventView(event)
}

const ACTION_PAST_TENSE = Object.freeze({
  [EVENT_ACTION.PUBLISH]: 'published',
  [EVENT_ACTION.UNPUBLISH]: 'unpublished',
  [EVENT_ACTION.CANCEL]: 'cancelled',
  [EVENT_ACTION.COMPLETE]: 'completed',
})

async function transitionOrganizationEvent(
  userId,
  organizationId,
  eventId,
  action,
  options = {},
) {
  const delayMs = options.delayMs ?? DEFAULT_DELAY_MS
  await wait(delayMs)
  await requireOrganizationAccess(userId, organizationId)

  const event = findOrganizationEvent(organizationId, eventId)
  if (!event) {
    throw new EventServiceError('Event not found for this organization.', {
      code: 'event_not_found',
      status: 404,
    })
  }

  const targetStatus = getEventActionTarget(event.status, action)
  if (!targetStatus) {
    throw new EventServiceError(
      `This event cannot be ${ACTION_PAST_TENSE[action] ?? 'updated'} from its current status.`,
      {
        code: 'invalid_event_transition',
        status: 409,
      },
    )
  }

  event.status = targetStatus
  event.updatedAt = new Date().toISOString()
  return toEventView(event)
}

export function publishOrganizationEvent(
  userId,
  organizationId,
  eventId,
  options = {},
) {
  return transitionOrganizationEvent(
    userId,
    organizationId,
    eventId,
    EVENT_ACTION.PUBLISH,
    options,
  )
}

export function unpublishOrganizationEvent(
  userId,
  organizationId,
  eventId,
  options = {},
) {
  return transitionOrganizationEvent(
    userId,
    organizationId,
    eventId,
    EVENT_ACTION.UNPUBLISH,
    options,
  )
}

export function cancelOrganizationEvent(
  userId,
  organizationId,
  eventId,
  options = {},
) {
  return transitionOrganizationEvent(
    userId,
    organizationId,
    eventId,
    EVENT_ACTION.CANCEL,
    options,
  )
}

export function completeOrganizationEvent(
  userId,
  organizationId,
  eventId,
  options = {},
) {
  return transitionOrganizationEvent(
    userId,
    organizationId,
    eventId,
    EVENT_ACTION.COMPLETE,
    options,
  )
}

export function setMockEventStatus(eventId, status) {
  if (!Object.values(EVENT_STATUS).includes(status)) {
    throw new EventServiceError('Unknown event status.', {
      code: 'invalid_event_status',
      status: 400,
    })
  }
  const event = events.find((candidate) => candidate.eventId === eventId)
  if (!event) {
    return null
  }
  event.status = status
  event.updatedAt = new Date().toISOString()
  return toEventView(event)
}
