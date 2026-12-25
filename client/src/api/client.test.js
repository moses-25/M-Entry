import test from 'node:test'
import assert from 'node:assert/strict'
import {
  API_FORBIDDEN_EVENT,
  API_UNAUTHORIZED_EVENT,
  request,
} from './client.js'
import { API_ERROR_KINDS, ApiError } from './errors.js'

const originalWindow = globalThis.window
const originalFetch = globalThis.fetch
const originalCustomEvent = globalThis.CustomEvent

function installBrowserStubs(responseStatus) {
  const target = new EventTarget()
  globalThis.window = target
  if (typeof globalThis.CustomEvent === 'undefined') {
    globalThis.CustomEvent = class CustomEvent extends Event {
      constructor(type, options) {
        super(type)
        this.detail = options?.detail
      }
    }
  }
  globalThis.fetch = async () =>
    new Response(JSON.stringify({ detail: 'Request rejected' }), {
      status: responseStatus,
      headers: { 'Content-Type': 'application/json' },
    })
  return target
}

test.afterEach(() => {
  if (originalWindow === undefined) {
    delete globalThis.window
  } else {
    globalThis.window = originalWindow
  }
  if (originalCustomEvent === undefined) {
    delete globalThis.CustomEvent
  } else {
    globalThis.CustomEvent = originalCustomEvent
  }
  if (originalFetch === undefined) {
    delete globalThis.fetch
  } else {
    globalThis.fetch = originalFetch
  }
})

test('401 responses emit the unauthorized event and reject with an ApiError', async () => {
  const target = installBrowserStubs(401)
  let unauthorizedCount = 0
  let forbiddenCount = 0
  target.addEventListener(API_UNAUTHORIZED_EVENT, () => {
    unauthorizedCount += 1
  })
  target.addEventListener(API_FORBIDDEN_EVENT, () => {
    forbiddenCount += 1
  })

  await assert.rejects(
    request('/auth/me'),
    (error) => {
      assert.ok(error instanceof ApiError)
      assert.equal(error.kind, API_ERROR_KINDS.HTTP)
      assert.equal(error.status, 401)
      return true
    },
  )
  assert.equal(unauthorizedCount, 1)
  assert.equal(forbiddenCount, 0)
})

test('403 responses emit the forbidden event without emitting unauthorized', async () => {
  const target = installBrowserStubs(403)
  let unauthorizedCount = 0
  let forbiddenCount = 0
  target.addEventListener(API_UNAUTHORIZED_EVENT, () => {
    unauthorizedCount += 1
  })
  target.addEventListener(API_FORBIDDEN_EVENT, () => {
    forbiddenCount += 1
  })

  await assert.rejects(
    request('/organizations/org-1/events'),
    (error) => {
      assert.ok(error instanceof ApiError)
      assert.equal(error.status, 403)
      return true
    },
  )
  assert.equal(unauthorizedCount, 0)
  assert.equal(forbiddenCount, 1)
})

test('other HTTP failures do not emit auth or forbidden events', async () => {
  const target = installBrowserStubs(500)
  let eventCount = 0
  target.addEventListener(API_UNAUTHORIZED_EVENT, () => {
    eventCount += 1
  })
  target.addEventListener(API_FORBIDDEN_EVENT, () => {
    eventCount += 1
  })

  await assert.rejects(
    request('/health'),
    (error) => error instanceof ApiError && error.status === 500,
  )
  assert.equal(eventCount, 0)
})
