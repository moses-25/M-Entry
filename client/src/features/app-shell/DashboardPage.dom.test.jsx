import { createElement } from 'react'
import { afterEach, beforeEach, test, vi } from 'vitest'
import assert from 'node:assert/strict'
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react'
import { AUTH_STATUS, AuthContext } from '../auth/authContext.js'
import { OrganizationSwitcher } from '../organizations/components/OrganizationSwitcher.jsx'
import { listMyOrganizations } from '../organizations/mockOrganizations.js'
import { OrganizationProvider } from '../organizations/OrganizationProvider.jsx'
import { DashboardPage } from './DashboardPage.jsx'

vi.mock('../organizations/mockOrganizations.js', async (importOriginal) => {
  const actual = await importOriginal()
  return {
    ...actual,
    listMyOrganizations: vi.fn(),
    getMyOrganization: vi.fn(),
  }
})

vi.mock('../integration/backendIntegration.js', () => ({
  checkBackendIntegration: vi.fn().mockResolvedValue({
    health: { status: 'healthy', message: 'API process is responding.' },
    readiness: {
      status: 'ready',
      message: 'Database connectivity confirmed.',
    },
  }),
}))

const OWNER_USER = {
  userId: 'user-owner',
  firstName: 'Grace',
  lastName: 'Wanjiku',
  email: 'grace@example.com',
  accountStatus: 'ACTIVE',
  roles: ['ORGANIZER'],
}

const ATTENDEE_USER = {
  userId: 'user-attendee',
  firstName: 'Amina',
  lastName: 'Otieno',
  email: 'amina@example.com',
  accountStatus: 'ACTIVE',
  roles: ['ATTENDEE'],
}

const ORG_NAIROBI = {
  organizationId: 'org-nairobi-live',
  organizationName: 'Nairobi Live Collective',
  description: 'Independent live music and culture events in Nairobi.',
  contactEmail: 'hello@nairobilive.example',
  contactPhone: '+254700100100',
  status: 'ACTIVE',
  organizationRole: 'OWNER',
  membershipStatus: 'ACTIVE',
  joinedAt: '2025-01-15T08:00:00.000Z',
}

function createDeferred() {
  let resolve
  let reject
  const promise = new Promise((resolvePromise, rejectPromise) => {
    resolve = resolvePromise
    reject = rejectPromise
  })
  return { promise, resolve, reject }
}

function authValue(user) {
  return {
    status: AUTH_STATUS.AUTHENTICATED,
    user,
    expiresAt: null,
    sessionNotice: null,
    login: vi.fn(),
    register: vi.fn(),
    logout: vi.fn(),
    clearSessionNotice: vi.fn(),
  }
}

function renderDashboard(user, { showSwitcher = true } = {}) {
  return render(
    createElement(
      AuthContext.Provider,
      { value: authValue(user) },
      createElement(
        OrganizationProvider,
        null,
        createElement(
          'div',
          null,
          showSwitcher
            ? createElement(OrganizationSwitcher)
            : null,
          createElement(DashboardPage),
        ),
      ),
    ),
  )
}

function getMainOrganizationAlert() {
  const heading = screen.getByRole('heading', {
    name: 'Unable to load organization',
  })
  const alert = heading.closest('[role="alert"]')
  assert.ok(alert)
  return alert
}

beforeEach(() => {
  listMyOrganizations.mockReset()
})

afterEach(() => {
  cleanup()
})

test('dashboard shows loading instead of empty state while initial organizations load', async () => {
  const initialRequest = createDeferred()
  listMyOrganizations.mockReturnValueOnce(initialRequest.promise)

  renderDashboard(OWNER_USER)

  assert.ok(screen.getByText('Loading active organization…'))
  assert.ok(screen.getByText('Loading organizations…'))
  assert.equal(
    screen.queryByRole('heading', { name: 'No active organization selected' }),
    null,
  )
  assert.equal(screen.queryByText('No active organization memberships'), null)
  assert.equal(listMyOrganizations.mock.calls.length, 1)

  await act(async () => {
    initialRequest.resolve([ORG_NAIROBI])
    await initialRequest.promise
  })

  assert.ok(
    await screen.findByRole('heading', { name: 'Nairobi Live Collective' }),
  )
  assert.equal(screen.queryByText('Loading active organization…'), null)
  assert.equal(
    screen.queryByRole('heading', { name: 'No active organization selected' }),
    null,
  )
  assert.ok(
    screen.getByRole('combobox', { name: 'Active organization' }),
  )
})

test('dashboard shows the initial error and retry restores organization context', async () => {
  const initialRequest = createDeferred()
  const retryRequest = createDeferred()
  listMyOrganizations
    .mockReturnValueOnce(initialRequest.promise)
    .mockReturnValueOnce(retryRequest.promise)

  renderDashboard(OWNER_USER)

  await act(async () => {
    initialRequest.reject(new Error('network unavailable'))
    await initialRequest.promise.catch(() => {})
  })

  const mainAlert = await waitFor(() => getMainOrganizationAlert())
  assert.match(
    mainAlert.textContent,
    /Organizations could not be loaded\. Check your connection and try again\./,
  )
  assert.equal(
    screen.queryByRole('heading', { name: 'No active organization selected' }),
    null,
  )
  assert.equal(screen.queryByText('No active organization memberships'), null)

  const alerts = screen.getAllByRole('alert')
  assert.equal(alerts.length, 2)
  assert.ok(
    alerts.some((alert) =>
      /Organizations could not be loaded/.test(alert.textContent),
    ),
  )
  assert.equal(listMyOrganizations.mock.calls.length, 1)

  fireEvent.click(within(mainAlert).getByRole('button', { name: 'Try again' }))

  assert.equal(listMyOrganizations.mock.calls.length, 2)
  assert.ok(screen.getByText('Loading active organization…'))
  assert.ok(screen.getByText('Loading organizations…'))
  assert.equal(
    screen.queryByRole('heading', { name: 'Unable to load organization' }),
    null,
  )

  await act(async () => {
    retryRequest.resolve([ORG_NAIROBI])
    await retryRequest.promise
  })

  assert.ok(
    await screen.findByRole('heading', { name: 'Nairobi Live Collective' }),
  )
  assert.equal(
    screen.queryByRole('heading', { name: 'Unable to load organization' }),
    null,
  )
  assert.equal(
    screen.queryByRole('heading', { name: 'No active organization selected' }),
    null,
  )
  assert.ok(
    screen.getByRole('option', { name: 'Nairobi Live Collective' }),
  )
})

test('attendee dashboard remains focused on personal tickets without organization states', async () => {
  const initialRequest = createDeferred()
  listMyOrganizations.mockReturnValueOnce(initialRequest.promise)

  renderDashboard(ATTENDEE_USER, { showSwitcher: false })

  assert.ok(
    screen.getByRole('heading', { level: 1, name: 'My tickets' }),
  )
  assert.ok(screen.getByText('Access boundaries'))
  assert.equal(screen.queryByText('Loading active organization…'), null)
  assert.equal(
    screen.queryByRole('heading', { name: 'No active organization selected' }),
    null,
  )

  await act(async () => {
    initialRequest.resolve([])
    await initialRequest.promise
  })

  assert.ok(
    screen.getByRole('heading', { level: 1, name: 'My tickets' }),
  )
  assert.ok(screen.getByText('Access boundaries'))
  assert.equal(screen.queryByText('Loading active organization…'), null)
  assert.equal(
    screen.queryByRole('heading', { name: 'No active organization selected' }),
    null,
  )
  assert.equal(
    screen.queryByRole('heading', { name: 'Unable to load organization' }),
    null,
  )
})
