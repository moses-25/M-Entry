import { createElement } from 'react'
import { afterEach, beforeEach, test } from 'vitest'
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
  login as loginRequest,
  resetMockAuth,
} from '../../features/auth/mockAuth.js'
import {
  clearMockSession,
  createMockSession,
} from '../../features/auth/mockSession.js'
import { resetMockOrganizations } from '../../features/organizations/mockOrganizations.js'
import { resetMockEvents } from '../../features/events/mockEvents.js'
import { resetMockTicketTiers } from '../../features/events/mockTicketTiers.js'
import { resetMockCheckout } from '../../features/checkout/mockCheckout.js'
import { resetMockTickets } from '../../features/tickets/mockTickets.js'
import { resetMockOrders } from '../../features/orders/mockOrders.js'
import { resetMockCheckIn } from '../../features/checkin/mockCheckin.js'

const FIND_OPTIONS = { timeout: 4000 }
const DEMO_PASSWORD = 'DemoPass123!'

const RESTRICTED_USER = {
  userId: 'limited-user',
  firstName: 'Rita',
  lastName: 'Restricted',
  email: 'restricted@example.com',
  phoneNumber: '+254700000099',
  accountStatus: 'ACTIVE',
  roles: [],
}

const ORGANIZER_WITHOUT_ORGANIZATION_USER = {
  userId: 'organizer-without-org',
  firstName: 'Oscar',
  lastName: 'Organizer',
  email: 'organizer-without-org@example.com',
  phoneNumber: '+254700000098',
  accountStatus: 'ACTIVE',
  roles: ['ORGANIZER'],
}

beforeEach(() => {
  clearMockSession()
  resetMockAuth()
  resetMockOrganizations()
  resetMockEvents()
  resetMockTicketTiers()
  resetMockCheckout()
  resetMockTickets()
  resetMockOrders()
  resetMockCheckIn()
})

afterEach(() => {
  cleanup()
  clearMockSession()
})

async function seedSession(email) {
  const result = await loginRequest(
    { email, password: DEMO_PASSWORD },
    { delayMs: 0 },
  )
  createMockSession(result.user)
}

function seedCustomSession(user) {
  createMockSession(user)
}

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

async function expectSafeRedirect(router, headingName) {
  await waitFor(
    () => {
      assert.equal(router.state.location.pathname, '/app')
    },
    { timeout: FIND_OPTIONS.timeout },
  )
  assert.ok(
    await screen.findByRole(
      'heading',
      { level: 1, name: headingName },
      FIND_OPTIONS,
    ),
  )
}

test('attendee with personalTickets can open ticket-wallet list and detail routes directly', async () => {
  await seedSession('amina@example.com')
  renderAt('/app/tickets')

  assert.ok(
    await screen.findByRole(
      'heading',
      { level: 1, name: 'Ticket wallet' },
      FIND_OPTIONS,
    ),
  )

  cleanup()
  clearMockSession()
  await seedSession('amina@example.com')
  renderAt('/app/tickets/tkt-wallet-1001')

  assert.ok(
    await screen.findByRole(
      'heading',
      { level: 1, name: 'Ticket details' },
      FIND_OPTIONS,
    ),
  )
})

test('users without personalTickets are redirected from ticket-wallet routes directly', async () => {
  const cases = [
    {
      email: 'grace@example.com',
      path: '/app/tickets',
      heading: 'Owner workspace',
    },
    {
      email: 'daniel@example.com',
      path: '/app/tickets/tkt-wallet-1001',
      heading: 'Manager workspace',
    },
    {
      email: 'brian.ochieng@example.com',
      path: '/app/tickets',
      heading: 'Usher check-in',
    },
  ]

  for (const scenario of cases) {
    cleanup()
    clearMockSession()
    await seedSession(scenario.email)
    const router = renderAt(scenario.path)

    await expectSafeRedirect(router, scenario.heading)
    assert.equal(screen.queryByRole('heading', { name: 'Ticket wallet' }), null)
    assert.equal(screen.queryByRole('heading', { name: 'Ticket details' }), null)
  }
})

test('usher with assignedCheckIn can open check-in list and event routes directly', async () => {
  await seedSession('brian.ochieng@example.com')
  renderAt('/app/check-in')

  assert.ok(
    await screen.findByRole(
      'heading',
      { level: 1, name: 'Assigned check-in events' },
      FIND_OPTIONS,
    ),
  )

  cleanup()
  clearMockSession()
  await seedSession('brian.ochieng@example.com')
  renderAt('/app/check-in/evt-rooftop-sessions')

  assert.ok(
    await screen.findByRole(
      'heading',
      { level: 1, name: 'Ticket check-in' },
      FIND_OPTIONS,
    ),
  )
})

test('users without assignedCheckIn are redirected from check-in routes directly', async () => {
  const cases = [
    {
      email: 'amina@example.com',
      path: '/app/check-in',
      heading: 'My tickets',
    },
    {
      email: 'grace@example.com',
      path: '/app/check-in/evt-rooftop-sessions',
      heading: 'Owner workspace',
    },
    {
      email: 'daniel@example.com',
      path: '/app/check-in',
      heading: 'Manager workspace',
    },
  ]

  for (const scenario of cases) {
    cleanup()
    clearMockSession()
    await seedSession(scenario.email)
    const router = renderAt(scenario.path)

    await expectSafeRedirect(router, scenario.heading)
    assert.equal(
      screen.queryByRole('heading', { name: 'Assigned check-in events' }),
      null,
    )
    assert.equal(
      screen.queryByRole('heading', { name: 'Ticket check-in' }),
      null,
    )
  }
})

test('organizer routes retain eventOperations access for owners and managers', async () => {
  await seedSession('grace@example.com')
  renderAt('/app/events')

  assert.ok(
    await screen.findByRole(
      'heading',
      { level: 1, name: 'Events' },
      FIND_OPTIONS,
    ),
  )

  cleanup()
  clearMockSession()
  await seedSession('daniel@example.com')
  renderAt('/app/orders')

  assert.ok(
    await screen.findByRole(
      'heading',
      { level: 1, name: 'Orders and attendees' },
      FIND_OPTIONS,
    ),
  )
})

test('organizer routes remain restricted for attendee, usher, and restricted contexts', async () => {
  const accountCases = [
    {
      email: 'amina@example.com',
      path: '/app/events',
      heading: 'My tickets',
    },
    {
      email: 'brian.ochieng@example.com',
      path: '/app/orders',
      heading: 'Usher check-in',
    },
  ]

  for (const scenario of accountCases) {
    cleanup()
    clearMockSession()
    await seedSession(scenario.email)
    const router = renderAt(scenario.path)

    await expectSafeRedirect(router, scenario.heading)
    assert.equal(screen.queryByRole('heading', { name: 'Events' }), null)
    assert.equal(
      screen.queryByRole('heading', { name: 'Orders and attendees' }),
      null,
    )
  }

  cleanup()
  clearMockSession()
  seedCustomSession(RESTRICTED_USER)
  const restrictedRouter = renderAt('/app/events')

  await expectSafeRedirect(restrictedRouter, 'No workspace assigned')
  assert.equal(screen.queryByRole('heading', { name: 'Events' }), null)
})

test('restricted users without capabilities are redirected from all capability-guarded routes', async () => {
  for (const path of ['/app/tickets', '/app/check-in', '/app/events']) {
    cleanup()
    clearMockSession()
    seedCustomSession(RESTRICTED_USER)
    const router = renderAt(path)

    await expectSafeRedirect(router, 'No workspace assigned')
  }
})

test('organizer without an active membership fails closed on capability-guarded routes', async () => {
  const cases = [
    { path: '/app/tickets', deniedHeading: 'Ticket wallet' },
    { path: '/app/check-in', deniedHeading: 'Assigned check-in events' },
    { path: '/app/events', deniedHeading: 'Events' },
  ]

  for (const scenario of cases) {
    cleanup()
    clearMockSession()
    seedCustomSession(ORGANIZER_WITHOUT_ORGANIZATION_USER)
    const router = renderAt(scenario.path)

    await expectSafeRedirect(router, 'Organization access required')
    assert.equal(
      screen.queryByRole('heading', { name: scenario.deniedHeading }),
      null,
    )
  }
})

test('unauthenticated direct navigation uses the existing login flow and returns to the requested route', async () => {
  const router = renderAt('/app/tickets')

  await waitFor(
    () => {
      assert.equal(router.state.location.pathname, '/login')
    },
    { timeout: FIND_OPTIONS.timeout },
  )
  assert.ok(
    await screen.findByRole(
      'heading',
      { level: 1, name: 'Welcome back' },
      FIND_OPTIONS,
    ),
  )

  fireEvent.click(
    screen.getByRole('button', { name: /amina@example\.com/i }),
  )
  fireEvent.click(screen.getByRole('button', { name: 'Sign in' }))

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

test('capability-guarded routes wait for authentication initialization before rendering or redirecting', async () => {
  await seedSession('brian.ochieng@example.com')
  const router = renderAt('/app/check-in/evt-rooftop-sessions')

  assert.ok(screen.getByText('Checking your session…'))
  assert.equal(
    router.state.location.pathname,
    '/app/check-in/evt-rooftop-sessions',
  )
  assert.equal(
    screen.queryByRole('heading', { name: 'Ticket check-in' }),
    null,
  )
  assert.equal(
    screen.queryByRole('heading', { name: 'Welcome back' }),
    null,
  )

  assert.ok(
    await screen.findByRole(
      'heading',
      { level: 1, name: 'Ticket check-in' },
      FIND_OPTIONS,
    ),
  )
})
