import test from 'node:test'
import assert from 'node:assert/strict'
import { ApiError } from '../../api/index.js'
import {
  BackendIntegrationError,
  checkBackendIntegration,
  getBackendHealth,
  getBackendReadiness,
} from './backendIntegration.js'

const originalFetch = globalThis.fetch

test.afterEach(() => {
  if (originalFetch === undefined) {
    delete globalThis.fetch
  } else {
    globalThis.fetch = originalFetch
  }
})

function installFetch(handler) {
  const calls = []
  globalThis.fetch = async (url, options) => {
    calls.push({ url, options })
    return handler(url, options)
  }
  return calls
}

function jsonResponse(payload, status = 200) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

test('health check uses the centralized client against the real health contract', async () => {
  const calls = installFetch(() => jsonResponse({ status: 'healthy' }))

  const result = await getBackendHealth()

  assert.deepEqual(result, {
    status: 'healthy',
    message: 'API process is responding.',
  })
  assert.equal(calls.length, 1)
  assert.equal(calls[0].url, '/api/health')
  assert.equal(calls[0].options.method, 'GET')
  assert.equal(calls[0].options.headers.get('Accept'), 'application/json')
  assert.equal(calls[0].options.headers.has('Authorization'), false)
})

test('readiness check reports confirmed database connectivity', async () => {
  const calls = installFetch(() =>
    jsonResponse({ status: 'ready', database: 'ok' }),
  )

  const result = await getBackendReadiness()

  assert.deepEqual(result, {
    status: 'ready',
    message: 'Database connectivity confirmed.',
  })
  assert.equal(calls[0].url, '/api/ready')
})

test('readiness 503 with the documented database payload maps to not ready', async () => {
  installFetch(() =>
    jsonResponse(
      { status: 'not_ready', database: 'unavailable' },
      503,
    ),
  )

  const result = await getBackendReadiness()

  assert.equal(result.status, 'not_ready')
  assert.match(result.message, /database connectivity is unavailable/i)
})

test('contract mismatches reject instead of implying backend health', async () => {
  installFetch(() => jsonResponse({ status: 'starting' }))
  await assert.rejects(
    getBackendHealth(),
    (error) => {
      assert.ok(error instanceof BackendIntegrationError)
      assert.equal(error.code, 'backend_contract_error')
      assert.equal(error.path, '/health')
      return true
    },
  )

  installFetch(() =>
    jsonResponse({ status: 'ready', database: 'ok' }, 500),
  )
  await assert.rejects(getBackendReadiness(), ApiError)

  installFetch(() =>
    jsonResponse({ status: 'not_ready', database: 'unknown' }, 503),
  )
  await assert.rejects(
    getBackendReadiness(),
    (error) => error instanceof ApiError && error.status === 503,
  )
})

test('combined status reports each endpoint independently on failure', async () => {
  installFetch((url) => {
    if (url === '/api/health') {
      return jsonResponse({ detail: 'health unavailable' }, 500)
    }
    throw new TypeError('connection refused')
  })

  const result = await checkBackendIntegration()

  assert.equal(result.health.status, 'unavailable')
  assert.equal(result.health.message, 'health unavailable')
  assert.equal(result.readiness.status, 'unavailable')
  assert.match(result.readiness.message, /network request failed/i)
})

test('combined status returns both confirmed statuses when endpoints respond', async () => {
  const calls = installFetch((url) => {
    if (url === '/api/health') {
      return jsonResponse({ status: 'healthy' })
    }
    return jsonResponse(
      { status: 'not_ready', database: 'unavailable' },
      503,
    )
  })

  const result = await checkBackendIntegration()

  assert.equal(result.health.status, 'healthy')
  assert.equal(result.readiness.status, 'not_ready')
  assert.equal(calls.length, 2)
})
