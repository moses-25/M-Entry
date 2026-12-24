import { createElement } from 'react'
import { afterEach, test } from 'vitest'
import assert from 'node:assert/strict'
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react'
import { BackendIntegrationCard } from './BackendIntegrationCard.jsx'

const originalFetch = globalThis.fetch

afterEach(() => {
  cleanup()
  if (originalFetch === undefined) {
    delete globalThis.fetch
  } else {
    globalThis.fetch = originalFetch
  }
})

function jsonResponse(payload, status = 200) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

test('dashboard card shows live health and readiness results', async () => {
  const calls = []
  globalThis.fetch = async (url) => {
    calls.push(url)
    if (url === '/api/health') {
      return jsonResponse({ status: 'healthy' })
    }
    return jsonResponse({ status: 'ready', database: 'ok' })
  }

  render(createElement(BackendIntegrationCard))

  assert.ok(screen.getByText(/Checking backend health and readiness/))
  assert.ok(await screen.findByText('Healthy'))
  assert.ok(await screen.findByText('Ready'))
  assert.ok(screen.getByText('API process is responding.'))
  assert.ok(screen.getByText('Database connectivity confirmed.'))
  assert.ok(screen.getByText(/workflows remain development-only mock data/))
  assert.deepEqual(calls.sort(), ['/api/health', '/api/ready'])
})

test('dashboard card renders documented readiness 503 and supports retry', async () => {
  let ready = false
  globalThis.fetch = async (url) => {
    if (url === '/api/health') {
      return jsonResponse({ status: 'healthy' })
    }
    if (!ready) {
      return jsonResponse(
        { status: 'not_ready', database: 'unavailable' },
        503,
      )
    }
    return jsonResponse({ status: 'ready', database: 'ok' })
  }

  render(createElement(BackendIntegrationCard))

  assert.ok(await screen.findByText('Not ready'))
  assert.ok(
    screen.getByText(
      'API process is responding, but database connectivity is unavailable.',
    ),
  )

  ready = true
  fireEvent.click(screen.getByRole('button', { name: 'Check again' }))

  await waitFor(() => {
    assert.ok(screen.getByText('Ready'))
  })
  assert.equal(screen.queryByText('Not ready'), null)
})

test('dashboard card reports network failures independently for both endpoints', async () => {
  globalThis.fetch = async () => {
    throw new TypeError('connection refused')
  }

  render(createElement(BackendIntegrationCard))

  await waitFor(() => {
    assert.equal(screen.getAllByText('Unavailable').length, 2)
  })
  assert.equal(
    screen.getAllByText(/network request failed/i).length,
    2,
  )
})
