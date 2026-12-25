import { createElement } from 'react'
import { afterEach, beforeEach, test, vi } from 'vitest'
import assert from 'node:assert/strict'
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { AppProviders } from '../providers/AppProviders.jsx'
import { routes } from './routes.jsx'
import {
  clearMockSession,
  createMockSession,
} from '../../features/auth/mockSession.js'
import {
  getMyOrganization,
  listMyOrganizations,
  resetMockOrganizations,
} from '../../features/organizations/mockOrganizations.js'

vi.mock(
  '../../features/organizations/mockOrganizations.js',
  async (importOriginal) => {
    const actual = await importOriginal()
    return {
      ...actual,
      listMyOrganizations: vi.fn(),
      getMyOrganization: vi.fn(),
    }
  },
)

vi.mock('../../features/integration/backendIntegration.js', () => ({
  checkBackendIntegration: vi.fn().mockResolvedValue({
    health: { status: 'healthy', message: 'API process is responding.' },
    readiness: {
      status: 'ready',
      message: 'Database connectivity confirmed.',
    },
  }),
}))

const FIND_OPTIONS = { timeout: 4000 }

const SWITCH_USER = {
  userId: 'user-switch',
  firstName: 'Sofia',
  lastName: 'Switch',
  email: 'sofia@example.com',
  phoneNumber: '+254700000097',
  accountStatus: 'ACTIVE',
  roles: ['ORGANIZER', 'ATTENDEE'],
}

const ORGANIZER_SWITCH_USER = {
  ...SWITCH_USER,
  userId: 'user-organizer-switch',
  email: 'organizer-switch@example.com',
  roles: ['ORGANIZER'],
}

const OWNER_ORG = {
  organizationId: 'org-switch-owner',
  organizationName: 'Owner Switch Collective',
  description: 'Organization where the user owns active membership.',
  contactEmail: 'owner@example.com',
  contactPhone: '+254700100001',
  status: 'ACTIVE',
  organizationRole: 'OWNER',
  membershipStatus: 'ACTIVE',
  joinedAt: '2025-01-15T08:00:00.000Z',
}

const MEMBERSHIP_WITHOUT_ROLE_ORG = {
  organizationId: 'org-switch-no-role',
  organizationName: 'Community Switch Group',
  description: 'Organization membership without a recognized organization role.',
  contactEmail: 'community@example.com',
  contactPhone: '+254700100002',
  status: 'ACTIVE',
  organizationRole: null,
  membershipStatus: 'ACTIVE',
  joinedAt: '2025-02-15T08:00:00.000Z',
}

beforeEach(() => {
  clearMockSession()
  resetMockOrganizations()
  listMyOrganizations.mockReset()
  getMyOrganization.mockReset()
  listMyOrganizations.mockResolvedValue([
    OWNER_ORG,
    MEMBERSHIP_WITHOUT_ROLE_ORG,
  ])
  getMyOrganization.mockImplementation(async (_userId, organizationId) => {
    if (organizationId === OWNER_ORG.organizationId) {
      return OWNER_ORG
    }
    if (organizationId === MEMBERSHIP_WITHOUT_ROLE_ORG.organizationId) {
      return MEMBERSHIP_WITHOUT_ROLE_ORG
    }
    throw new Error(`Unexpected organization: ${organizationId}`)
  })
})

afterEach(() => {
  cleanup()
  clearMockSession()
})

function renderAt(initialPath) {
  const router = createMemoryRouter(routes, {
    initialEntries: [initialPath],
  })
  render(
    createElement(
      AppProviders,
      null,
      createElement(RouterProvider, { router }),
    ),
  )
  return router
}

test('switching active organization re-evaluates navigation and guarded route access', async () => {
  createMockSession(SWITCH_USER)
  const router = renderAt('/app')

  assert.ok(
    await screen.findByRole(
      'heading',
      { level: 1, name: 'Owner workspace' },
      FIND_OPTIONS,
    ),
  )
  assert.equal(screen.queryByRole('link', { name: 'My tickets' }), null)
  assert.ok(screen.getByRole('link', { name: 'Events' }))

  fireEvent.change(
    screen.getByRole('combobox', { name: 'Active organization' }),
    { target: { value: MEMBERSHIP_WITHOUT_ROLE_ORG.organizationId } },
  )

  assert.ok(
    await screen.findByRole(
      'heading',
      { level: 1, name: 'My tickets' },
      FIND_OPTIONS,
    ),
  )
  assert.equal(screen.queryByRole('link', { name: 'Events' }), null)
  fireEvent.click(screen.getByRole('link', { name: 'My tickets' }))

  await waitFor(
    () => {
      assert.equal(router.state.location.pathname, '/app/tickets')
    },
    { timeout: FIND_OPTIONS.timeout },
  )
  assert.ok(
    await screen.findByRole(
      'heading',
      { level: 1, name: 'Ticket wallet' },
      FIND_OPTIONS,
    ),
  )
})

test('switching to an organization without an organizer role revokes organizer route access', async () => {
  createMockSession(ORGANIZER_SWITCH_USER)
  const router = renderAt('/app/events')

  assert.ok(
    await screen.findByRole(
      'heading',
      { level: 1, name: 'Events' },
      FIND_OPTIONS,
    ),
  )

  fireEvent.change(
    screen.getByRole('combobox', { name: 'Active organization' }),
    { target: { value: MEMBERSHIP_WITHOUT_ROLE_ORG.organizationId } },
  )

  await waitFor(
    () => {
      assert.equal(router.state.location.pathname, '/app')
    },
    { timeout: FIND_OPTIONS.timeout },
  )
  assert.ok(
    await screen.findByRole(
      'heading',
      { level: 1, name: 'Organization access required' },
      FIND_OPTIONS,
    ),
  )
  assert.equal(screen.queryByRole('heading', { name: 'Events' }), null)
})
