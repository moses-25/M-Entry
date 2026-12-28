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
} from '@testing-library/react'
import { AUTH_STATUS, AuthContext } from '../auth/authContext.js'
import { useWorkspace } from '../app-shell/useWorkspace.js'
import { OrganizationSwitcher } from './components/OrganizationSwitcher.jsx'
import { OrganizationProvider } from './OrganizationProvider.jsx'
import {
  getMyOrganization,
  listMyOrganizations,
} from './mockOrganizations.js'
import { useOrganizations } from './useOrganizations.js'

vi.mock('./mockOrganizations.js', async (importOriginal) => {
  const actual = await importOriginal()
  return {
    ...actual,
    listMyOrganizations: vi.fn(),
    getMyOrganization: vi.fn(),
  }
})

const OWNER_USER = {
  userId: 'user-owner',
  firstName: 'Grace',
  lastName: 'Wanjiku',
  email: 'grace@example.com',
  accountStatus: 'ACTIVE',
  roles: ['ORGANIZER'],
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

const ORG_COAST = {
  organizationId: 'org-coast-culture',
  organizationName: 'Coast Culture Group',
  description: 'Community-led arts and heritage events along the coast.',
  contactEmail: 'hello@coastculture.example',
  contactPhone: '+254700100200',
  status: 'ACTIVE',
  organizationRole: 'OWNER',
  membershipStatus: 'ACTIVE',
  joinedAt: '2025-06-02T09:30:00.000Z',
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
    status: user ? AUTH_STATUS.AUTHENTICATED : AUTH_STATUS.UNAUTHENTICATED,
    user,
    expiresAt: null,
    sessionNotice: null,
    login: vi.fn(),
    register: vi.fn(),
    logout: vi.fn(),
    clearSessionNotice: vi.fn(),
  }
}

function renderWithAuth(user, children) {
  const tree = (currentUser) =>
    createElement(
      AuthContext.Provider,
      { value: authValue(currentUser) },
      createElement(OrganizationProvider, null, children),
    )
  const view = render(tree(user))
  return {
    ...view,
    setUser(nextUser) {
      view.rerender(tree(nextUser))
    },
  }
}

function WorkspaceProbe({ showSwitcher = false }) {
  const { status, activeOrganization, error } = useOrganizations()
  const workspace = useWorkspace()

  return (
    <div>
      <p data-testid="organization-status">{status}</p>
      <p data-testid="workspace-status">{workspace.organizationStatus}</p>
      <p data-testid="organization-error">{error ?? ''}</p>
      <p data-testid="workspace-error">{workspace.organizationError ?? ''}</p>
      <p data-testid="active-organization">
        {activeOrganization?.organizationName ?? ''}
      </p>
      <p data-testid="workspace-kind">{workspace.workspace.kind}</p>
      <button
        type="button"
        onClick={() => workspace.refreshOrganizations()}
      >
        Retry workspace
      </button>
      {showSwitcher && <OrganizationSwitcher />}
    </div>
  )
}

beforeEach(() => {
  listMyOrganizations.mockReset()
  getMyOrganization.mockReset()
})

afterEach(() => {
  cleanup()
})

test('authenticated initial load is LOADING before the organization request resolves', async () => {
  const initialRequest = createDeferred()
  listMyOrganizations.mockReturnValueOnce(initialRequest.promise)

  renderWithAuth(OWNER_USER, createElement(WorkspaceProbe))

  assert.equal(screen.getByTestId('organization-status').textContent, 'loading')
  assert.equal(screen.getByTestId('workspace-status').textContent, 'loading')
  assert.equal(screen.getByTestId('workspace-kind').textContent, 'loading')
  assert.equal(screen.getByTestId('organization-error').textContent, '')
  assert.equal(screen.getByTestId('workspace-error').textContent, '')
  assert.equal(listMyOrganizations.mock.calls.length, 1)
  assert.equal(listMyOrganizations.mock.calls[0][0], OWNER_USER.userId)

  await act(async () => {
    initialRequest.resolve([ORG_NAIROBI])
    await initialRequest.promise
  })

  await waitFor(() => {
    assert.equal(screen.getByTestId('organization-status').textContent, 'ready')
  })
  assert.equal(
    screen.getByTestId('active-organization').textContent,
    'Nairobi Live Collective',
  )
  assert.equal(screen.getByTestId('workspace-kind').textContent, 'owner')
  assert.equal(screen.getByTestId('organization-error').textContent, '')
  assert.equal(screen.getByTestId('workspace-error').textContent, '')
})

test('unauthenticated sessions stay IDLE and do not fetch organizations', () => {
  renderWithAuth(null, createElement(WorkspaceProbe))

  assert.equal(screen.getByTestId('organization-status').textContent, 'idle')
  assert.equal(screen.getByTestId('workspace-status').textContent, 'idle')
  assert.equal(listMyOrganizations.mock.calls.length, 0)
})

test('signing out returns to IDLE and ignores an in-flight organization response', async () => {
  const initialRequest = createDeferred()
  listMyOrganizations.mockReturnValueOnce(initialRequest.promise)
  const view = renderWithAuth(OWNER_USER, createElement(WorkspaceProbe))

  assert.equal(screen.getByTestId('organization-status').textContent, 'loading')

  view.setUser(null)

  await waitFor(() => {
    assert.equal(screen.getByTestId('organization-status').textContent, 'idle')
  })

  await act(async () => {
    initialRequest.resolve([ORG_NAIROBI])
    await initialRequest.promise
  })

  assert.equal(screen.getByTestId('organization-status').textContent, 'idle')
  assert.equal(screen.getByTestId('active-organization').textContent, '')
  assert.equal(screen.getByTestId('workspace-error').textContent, '')
})

test('initial organization failure exposes the error and workspace retry restores context', async () => {
  const initialRequest = createDeferred()
  const retryRequest = createDeferred()
  listMyOrganizations
    .mockReturnValueOnce(initialRequest.promise)
    .mockReturnValueOnce(retryRequest.promise)

  renderWithAuth(OWNER_USER, createElement(WorkspaceProbe))

  await act(async () => {
    initialRequest.reject(new Error('network unavailable'))
    await initialRequest.promise.catch(() => {})
  })

  await waitFor(() => {
    assert.equal(screen.getByTestId('organization-status').textContent, 'error')
  })
  assert.match(
    screen.getByTestId('organization-error').textContent,
    /Organizations could not be loaded/,
  )
  assert.equal(
    screen.getByTestId('workspace-error').textContent,
    screen.getByTestId('organization-error').textContent,
  )
  assert.equal(listMyOrganizations.mock.calls.length, 1)

  fireEvent.click(screen.getByRole('button', { name: 'Retry workspace' }))

  assert.equal(listMyOrganizations.mock.calls.length, 2)
  assert.equal(screen.getByTestId('organization-status').textContent, 'loading')
  assert.equal(screen.getByTestId('workspace-error').textContent, '')

  await act(async () => {
    retryRequest.resolve([ORG_NAIROBI])
    await retryRequest.promise
  })

  await waitFor(() => {
    assert.equal(screen.getByTestId('organization-status').textContent, 'ready')
  })
  assert.equal(
    screen.getByTestId('active-organization').textContent,
    'Nairobi Live Collective',
  )
  assert.equal(screen.getByTestId('workspace-error').textContent, '')
})

test('a stale initial response cannot overwrite a newer refresh request', async () => {
  const initialRequest = createDeferred()
  const retryRequest = createDeferred()
  listMyOrganizations
    .mockReturnValueOnce(initialRequest.promise)
    .mockReturnValueOnce(retryRequest.promise)

  renderWithAuth(OWNER_USER, createElement(WorkspaceProbe))

  fireEvent.click(screen.getByRole('button', { name: 'Retry workspace' }))

  assert.equal(listMyOrganizations.mock.calls.length, 2)
  assert.equal(screen.getByTestId('organization-status').textContent, 'loading')

  await act(async () => {
    initialRequest.reject(new Error('stale failure'))
    await initialRequest.promise.catch(() => {})
  })

  assert.equal(screen.getByTestId('organization-status').textContent, 'loading')
  assert.equal(screen.getByTestId('workspace-error').textContent, '')

  await act(async () => {
    retryRequest.resolve([ORG_COAST])
    await retryRequest.promise
  })

  await waitFor(() => {
    assert.equal(screen.getByTestId('organization-status').textContent, 'ready')
  })
  assert.equal(
    screen.getByTestId('active-organization').textContent,
    'Coast Culture Group',
  )
})

test('stale refresh completion is ignored after a newer refresh succeeds', async () => {
  const firstRefresh = createDeferred()
  const secondRefresh = createDeferred()
  listMyOrganizations
    .mockReturnValueOnce(Promise.resolve([ORG_NAIROBI]))
    .mockReturnValueOnce(firstRefresh.promise)
    .mockReturnValueOnce(secondRefresh.promise)

  renderWithAuth(OWNER_USER, createElement(WorkspaceProbe))

  await waitFor(() => {
    assert.equal(screen.getByTestId('organization-status').textContent, 'ready')
  })

  const retryButton = screen.getByRole('button', { name: 'Retry workspace' })
  fireEvent.click(retryButton)
  fireEvent.click(retryButton)

  assert.equal(listMyOrganizations.mock.calls.length, 3)

  await act(async () => {
    secondRefresh.resolve([ORG_COAST])
    await secondRefresh.promise
  })

  await waitFor(() => {
    assert.equal(
      screen.getByTestId('active-organization').textContent,
      'Coast Culture Group',
    )
  })

  await act(async () => {
    firstRefresh.reject(new Error('stale refresh failure'))
    await firstRefresh.promise.catch(() => {})
  })

  assert.equal(screen.getByTestId('organization-status').textContent, 'ready')
  assert.equal(
    screen.getByTestId('active-organization').textContent,
    'Coast Culture Group',
  )
  assert.equal(screen.getByTestId('workspace-error').textContent, '')
})

test('OrganizationSwitcher preserves loading, error, and retry behavior', async () => {
  const initialRequest = createDeferred()
  const retryRequest = createDeferred()
  listMyOrganizations
    .mockReturnValueOnce(initialRequest.promise)
    .mockReturnValueOnce(retryRequest.promise)

  renderWithAuth(
    OWNER_USER,
    createElement(WorkspaceProbe, { showSwitcher: true }),
  )

  assert.ok(screen.getByText('Loading organizations…'))
  assert.equal(screen.queryByText('No active organization memberships'), null)

  await act(async () => {
    initialRequest.reject(new Error('network unavailable'))
    await initialRequest.promise.catch(() => {})
  })

  const alert = await screen.findByRole('alert')
  assert.match(
    alert.textContent,
    /Organizations could not be loaded\. Check your connection and try again\./,
  )
  assert.equal(screen.queryByText('No active organization memberships'), null)

  fireEvent.click(screen.getByRole('button', { name: 'Try again' }))

  assert.equal(listMyOrganizations.mock.calls.length, 2)
  assert.ok(screen.getByText('Loading organizations…'))

  await act(async () => {
    retryRequest.resolve([ORG_NAIROBI])
    await retryRequest.promise
  })

  assert.ok(
    await screen.findByRole('combobox', { name: 'Active organization' }),
  )
  assert.ok(
    screen.getByRole('option', { name: 'Nairobi Live Collective' }),
  )
})

test('OrganizationSwitcher select uses shared control grammar with cobalt borders and a chevron', async () => {
  const request = createDeferred()
  listMyOrganizations.mockReturnValueOnce(request.promise)
  getMyOrganization.mockResolvedValue(ORG_NAIROBI)

  renderWithAuth(
    OWNER_USER,
    createElement(WorkspaceProbe, { showSwitcher: true }),
  )

  await act(async () => {
    request.resolve([ORG_NAIROBI])
    await request.promise
  })

  const select = await screen.findByRole('combobox', {
    name: 'Active organization',
  })
  assert.match(select.className, /appearance-none/)
  assert.match(select.className, /hover:border-\(--color-cobalt-border\)/)
  assert.match(select.className, /focus:border-\(--color-cobalt-border\)/)
  assert.doesNotMatch(select.className, /--color-info/)
  assert.ok(select.parentElement.querySelector('[aria-hidden="true"] svg'))
})
