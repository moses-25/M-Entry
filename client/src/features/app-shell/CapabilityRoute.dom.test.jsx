import { createElement } from 'react'
import { afterEach, beforeEach, test, vi } from 'vitest'
import assert from 'node:assert/strict'
import { cleanup, render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router'
import { CapabilityRoute } from './CapabilityRoute.jsx'
import { useWorkspace } from './useWorkspace.js'
import { WORKSPACE_KINDS } from './workspaceContext.js'

vi.mock('./useWorkspace.js', () => ({
  useWorkspace: vi.fn(),
}))

beforeEach(() => {
  useWorkspace.mockReset()
})

afterEach(() => {
  cleanup()
})

function renderGuard(workspace) {
  useWorkspace.mockReturnValue({ workspace })
  render(
    createElement(
      MemoryRouter,
      { initialEntries: ['/app/tickets'] },
      createElement(
        Routes,
        null,
        createElement(Route, {
          path: '/app/tickets',
          element: createElement(
            CapabilityRoute,
            { capability: 'personalTickets' },
            createElement('p', null, 'Protected ticket content'),
          ),
        }),
        createElement(Route, {
          path: '/app',
          element: createElement('p', null, 'Safe application route'),
        }),
      ),
    ),
  )
}

test('CapabilityRoute renders content when the capability is explicitly granted', () => {
  renderGuard({
    kind: WORKSPACE_KINDS.ATTENDEE,
    capabilities: { personalTickets: true },
  })

  assert.ok(screen.getByText('Protected ticket content'))
  assert.equal(screen.queryByText('Safe application route'), null)
})

test('CapabilityRoute fails closed when capability information is missing or not explicitly true', async () => {
  renderGuard({
    kind: WORKSPACE_KINDS.ATTENDEE,
    capabilities: undefined,
  })

  assert.equal(screen.queryByText('Protected ticket content'), null)
  assert.ok(await screen.findByText('Safe application route'))

  cleanup()
  renderGuard({
    kind: WORKSPACE_KINDS.ATTENDEE,
    capabilities: { personalTickets: 'true' },
  })

  assert.equal(screen.queryByText('Protected ticket content'), null)
  assert.ok(await screen.findByText('Safe application route'))

  cleanup()
  renderGuard(null)

  assert.equal(screen.queryByText('Protected ticket content'), null)
  assert.ok(await screen.findByText('Safe application route'))
})

test('CapabilityRoute waits with the workspace loading state before evaluating access', () => {
  renderGuard({
    kind: WORKSPACE_KINDS.LOADING,
    capabilities: { personalTickets: false },
  })

  assert.ok(screen.getAllByRole('status').length >= 1)
  assert.ok(screen.getByText('Loading workspace access…'))
  assert.equal(screen.queryByText('Protected ticket content'), null)
  assert.equal(screen.queryByText('Safe application route'), null)
})
