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
import { AppProviders } from './providers/AppProviders.jsx'
import { routes } from './router/routes.jsx'
import { clearMockSession } from '../features/auth/mockSession.js'
import { resetMockAuth } from '../features/auth/mockAuth.js'
import { resetMockOrganizations } from '../features/organizations/mockOrganizations.js'
import { resetMockEvents } from '../features/events/mockEvents.js'
import { resetMockTicketTiers } from '../features/events/mockTicketTiers.js'
import { resetMockCheckout } from '../features/checkout/mockCheckout.js'
import { resetMockTickets } from '../features/tickets/mockTickets.js'
import { resetMockOrders } from '../features/orders/mockOrders.js'
import { resetMockCheckIn } from '../features/checkin/mockCheckin.js'

const FIND_OPTIONS = { timeout: 4000 }

beforeEach(() => {
  setOnlineStatus(true)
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
})

function setOnlineStatus(isOnline) {
  Object.defineProperty(window.navigator, 'onLine', {
    value: isOnline,
    configurable: true,
  })
}

function renderApp(initialPath) {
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

test('protected deep link redirects to login and reopens after sign-in', async () => {
  const router = renderApp('/app/tickets/tkt-wallet-1001')

  await waitFor(
    () => {
      assert.equal(router.state.location.pathname, '/login')
    },
    { timeout: FIND_OPTIONS.timeout },
  )

  await waitFor(
    () => {
      assert.equal(
        screen.getByRole('heading', { level: 1 }).textContent,
        'Welcome back',
      )
    },
    { timeout: FIND_OPTIONS.timeout },
  )

  fireEvent.click(
    screen.getByRole('button', { name: /amina@example\.com/i }),
  )
  fireEvent.click(screen.getByRole('button', { name: 'Sign in' }))

  await waitFor(
    () => {
      assert.equal(
        router.state.location.pathname,
        '/app/tickets/tkt-wallet-1001',
      )
    },
    { timeout: FIND_OPTIONS.timeout },
  )

  assert.ok(
    await screen.findByRole(
      'heading',
      { name: 'Ticket details' },
      FIND_OPTIONS,
    ),
  )
  assert.ok(await screen.findByText('Rooftop Sessions', {}, FIND_OPTIONS))
  assert.ok(screen.getByText('Demo QR credential — not valid for entry'))
  assert.ok(screen.getAllByText('Issued').length >= 1)
  assert.ok(
    screen.getByTitle(/Demo QR credential for ticket tkt-wallet-1001/i),
  )
  assert.equal(
    screen.queryByText(/mock-server-issued-not-valid-9101/),
    null,
  )
})

test('visitor can browse published events and start a pending checkout', async () => {
  const router = renderApp('/events')

  const rooftopLink = await screen.findByRole(
    'link',
    { name: 'Rooftop Sessions' },
    FIND_OPTIONS,
  )
  assert.equal(screen.queryByText('Nairobi Sound Night'), null)
  assert.equal(screen.queryByText('Lamu Heritage Concert'), null)

  fireEvent.click(rooftopLink)
  await waitFor(() => {
    assert.equal(
      router.state.location.pathname,
      '/events/evt-rooftop-sessions',
    )
  })
  assert.ok(
    await screen.findByRole(
      'heading',
      { level: 1, name: 'Rooftop Sessions' },
      FIND_OPTIONS,
    ),
  )

  fireEvent.click(screen.getByRole('link', { name: 'Choose tickets' }))

  assert.ok(
    await screen.findByRole(
      'heading',
      { level: 2, name: 'Choose tickets' },
      FIND_OPTIONS,
    ),
  )
  const quantityInput = screen.getByLabelText(
    'Quantity for General Admission',
  )
  fireEvent.change(quantityInput, { target: { value: '1' } })
  fireEvent.click(
    screen.getByRole('button', { name: 'Continue to payment' }),
  )

  assert.ok(
    await screen.findByRole(
      'heading',
      { level: 2, name: 'Rooftop Sessions' },
      FIND_OPTIONS,
    ),
  )
  assert.ok(
    await screen.findByText(
      'Awaiting payment confirmation',
      {},
      FIND_OPTIONS,
    ),
  )
  assert.ok(screen.getByText('Awaiting confirmation'))
  assert.ok(screen.getByRole('button', { name: 'Check payment status' }))
  assert.equal(screen.queryByText('Payment confirmed'), null)
})

test('assigned usher can scan a ticket, see duplicate feedback, and offline safeguards', async () => {
  const router = renderApp('/app/check-in/evt-rooftop-sessions')

  await waitFor(
    () => {
      assert.equal(router.state.location.pathname, '/login')
    },
    { timeout: FIND_OPTIONS.timeout },
  )

  await waitFor(
    () => {
      assert.equal(
        screen.getByRole('heading', { level: 1 }).textContent,
        'Welcome back',
      )
    },
    { timeout: FIND_OPTIONS.timeout },
  )

  fireEvent.click(
    screen.getByRole('button', { name: /brian\.ochieng@example\.com/i }),
  )
  fireEvent.click(screen.getByRole('button', { name: 'Sign in' }))

  await waitFor(
    () => {
      assert.equal(
        router.state.location.pathname,
        '/app/check-in/evt-rooftop-sessions',
      )
    },
    { timeout: FIND_OPTIONS.timeout },
  )

  assert.ok(
    await screen.findByRole(
      'heading',
      { level: 2, name: 'Scan ticket QR' },
      FIND_OPTIONS,
    ),
  )

  const payload =
    'm-entry-demo-ticket:tkt-wallet-1001:mock-server-issued-not-valid-9101'
  const payloadInput = screen.getByLabelText(/Ticket QR payload/)
  fireEvent.change(payloadInput, { target: { value: payload } })
  fireEvent.click(screen.getByRole('button', { name: 'Verify ticket' }))

  assert.ok(
    await screen.findByRole(
      'heading',
      { name: 'Ticket accepted' },
      FIND_OPTIONS,
    ),
  )
  assert.ok(screen.getByText('Ticket accepted for check-in.'))
  assert.equal(screen.queryByText(payload), null)
  assert.equal(screen.queryByDisplayValue(payload), null)

  fireEvent.change(screen.getByLabelText(/Ticket QR payload/), {
    target: { value: payload },
  })
  fireEvent.click(screen.getByRole('button', { name: 'Verify ticket' }))

  assert.ok(
    await screen.findByRole(
      'heading',
      { name: 'Duplicate ticket' },
      FIND_OPTIONS,
    ),
  )
  assert.ok(
    screen.getByText('This ticket has already been checked in.'),
  )

  setOnlineStatus(false)
  window.dispatchEvent(new window.Event('offline'))

  assert.ok(await screen.findByText('You are offline', {}, FIND_OPTIONS))
  assert.equal(screen.getByLabelText(/Ticket QR payload/).disabled, true)
  assert.equal(
    screen.getByRole('button', { name: 'Verify ticket' }).disabled,
    true,
  )
})

test('mobile workspace navigation closes with Escape and restores focus', async () => {
  renderApp('/login')

  fireEvent.click(
    screen.getByRole('button', { name: /amina@example\.com/i }),
  )
  fireEvent.click(screen.getByRole('button', { name: 'Sign in' }))

  const menuButton = await screen.findByRole(
    'button',
    { name: 'Menu' },
    FIND_OPTIONS,
  )
  assert.equal(menuButton.getAttribute('aria-expanded'), 'false')
  assert.equal(document.getElementById('mobile-workspace-navigation'), null)

  fireEvent.click(menuButton)

  const drawer = document.getElementById('mobile-workspace-navigation')
  assert.ok(drawer)
  assert.match(drawer.textContent, /Sign out/)
  assert.equal(menuButton.getAttribute('aria-expanded'), 'true')

  fireEvent.keyDown(window, { key: 'Escape' })

  assert.equal(document.getElementById('mobile-workspace-navigation'), null)
  assert.equal(menuButton.getAttribute('aria-expanded'), 'false')
  assert.equal(document.activeElement, menuButton)
})
