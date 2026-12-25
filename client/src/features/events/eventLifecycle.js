export const EVENT_STATUS = Object.freeze({
  DRAFT: 'DRAFT',
  PUBLISHED: 'PUBLISHED',
  CANCELLED: 'CANCELLED',
  COMPLETED: 'COMPLETED',
})

export const EVENT_ACTION = Object.freeze({
  PUBLISH: 'publish',
  UNPUBLISH: 'unpublish',
  CANCEL: 'cancel',
  COMPLETE: 'complete',
})

const TRANSITIONS = Object.freeze({
  DRAFT: Object.freeze({
    [EVENT_ACTION.PUBLISH]: EVENT_STATUS.PUBLISHED,
    [EVENT_ACTION.CANCEL]: EVENT_STATUS.CANCELLED,
  }),
  PUBLISHED: Object.freeze({
    [EVENT_ACTION.UNPUBLISH]: EVENT_STATUS.DRAFT,
    [EVENT_ACTION.COMPLETE]: EVENT_STATUS.COMPLETED,
    [EVENT_ACTION.CANCEL]: EVENT_STATUS.CANCELLED,
  }),
  CANCELLED: Object.freeze({}),
  COMPLETED: Object.freeze({}),
})

export function getAvailableEventActions(status) {
  const transitions = TRANSITIONS[status] ?? {}
  return Object.entries(transitions).map(([action, targetStatus]) => ({
    action,
    targetStatus,
  }))
}

export function getEventActionTarget(status, action) {
  return TRANSITIONS[status]?.[action] ?? null
}
