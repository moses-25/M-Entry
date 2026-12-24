import { getMockEventRecords } from '../events/mockEvents.js'
import { EVENT_STATUS } from '../events/eventLifecycle.js'

const DEFAULT_DELAY_MS = 250

export class PublicEventServiceError extends Error {
  constructor(message, options = {}) {
    super(message)
    this.name = 'PublicEventServiceError'
    this.code = options.code ?? 'public_event_error'
    this.status = options.status ?? null
  }
}

function wait(delayMs) {
  return new Promise((resolve) => {
    setTimeout(resolve, delayMs)
  })
}

function toPublicEventView(event) {
  return {
    eventId: event.eventId,
    title: event.title,
    description: event.description,
    venueName: event.venueName,
    venueAddress: event.venueAddress,
    startsAt: event.startsAt,
    endsAt: event.endsAt,
  }
}

function getPublishedEventRecords() {
  return getMockEventRecords().filter(
    (event) => event.status === EVENT_STATUS.PUBLISHED,
  )
}

export async function listPublicEvents(options = {}) {
  const delayMs = options.delayMs ?? DEFAULT_DELAY_MS
  await wait(delayMs)

  return getPublishedEventRecords()
    .sort((first, second) => first.startsAt.localeCompare(second.startsAt))
    .map(toPublicEventView)
}

export async function getPublicEvent(eventId, options = {}) {
  const delayMs = options.delayMs ?? DEFAULT_DELAY_MS
  await wait(delayMs)

  const event = getPublishedEventRecords().find(
    (candidate) => candidate.eventId === eventId,
  )

  if (!event) {
    throw new PublicEventServiceError(
      'This event is not available publicly. It may be unpublished, cancelled, or removed.',
      {
        code: 'public_event_not_found',
        status: 404,
      },
    )
  }

  return toPublicEventView(event)
}
