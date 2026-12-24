import test from 'node:test'
import assert from 'node:assert/strict'
import {
  EVENT_ACTION,
  EVENT_STATUS,
  getAvailableEventActions,
  getEventActionTarget,
} from './eventLifecycle.js'

test('draft events expose publish and cancel actions', () => {
  assert.deepEqual(getAvailableEventActions(EVENT_STATUS.DRAFT), [
    { action: EVENT_ACTION.PUBLISH, targetStatus: EVENT_STATUS.PUBLISHED },
    { action: EVENT_ACTION.CANCEL, targetStatus: EVENT_STATUS.CANCELLED },
  ])
})

test('published events expose unpublish, complete, and cancel actions', () => {
  assert.deepEqual(getAvailableEventActions(EVENT_STATUS.PUBLISHED), [
    { action: EVENT_ACTION.UNPUBLISH, targetStatus: EVENT_STATUS.DRAFT },
    { action: EVENT_ACTION.COMPLETE, targetStatus: EVENT_STATUS.COMPLETED },
    { action: EVENT_ACTION.CANCEL, targetStatus: EVENT_STATUS.CANCELLED },
  ])
})

test('cancelled, completed, and unknown statuses expose no actions', () => {
  assert.deepEqual(getAvailableEventActions(EVENT_STATUS.CANCELLED), [])
  assert.deepEqual(getAvailableEventActions(EVENT_STATUS.COMPLETED), [])
  assert.deepEqual(getAvailableEventActions('UNKNOWN'), [])
})

test('transition targets only allow documented lifecycle moves', () => {
  assert.equal(
    getEventActionTarget(EVENT_STATUS.DRAFT, EVENT_ACTION.PUBLISH),
    EVENT_STATUS.PUBLISHED,
  )
  assert.equal(
    getEventActionTarget(EVENT_STATUS.PUBLISHED, EVENT_ACTION.UNPUBLISH),
    EVENT_STATUS.DRAFT,
  )
  assert.equal(
    getEventActionTarget(EVENT_STATUS.PUBLISHED, EVENT_ACTION.CANCEL),
    EVENT_STATUS.CANCELLED,
  )
  assert.equal(
    getEventActionTarget(EVENT_STATUS.PUBLISHED, EVENT_ACTION.COMPLETE),
    EVENT_STATUS.COMPLETED,
  )
  assert.equal(
    getEventActionTarget(EVENT_STATUS.DRAFT, EVENT_ACTION.UNPUBLISH),
    null,
  )
  assert.equal(
    getEventActionTarget(EVENT_STATUS.DRAFT, EVENT_ACTION.COMPLETE),
    null,
  )
  assert.equal(
    getEventActionTarget(EVENT_STATUS.CANCELLED, EVENT_ACTION.PUBLISH),
    null,
  )
})
