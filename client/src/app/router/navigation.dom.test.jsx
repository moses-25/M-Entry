import { createElement } from 'react'
import { afterEach, beforeEach, test } from 'vitest'
import assert from 'node:assert/strict'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { AppProviders } from '../providers/AppProviders.jsx'
import { AppRouter } from './AppRouter.jsx'
import { clearMockSession } from '../../features/auth/mockSession.js'
import { resetMockAuth } from '../../features/auth/mockAuth.js'
import { resetMockEvents } from '../../features/events/mockEvents.js'
import { resetMockTicketTiers } from '../../features/events/mockTicketTiers.js'
import { resetMockCheckout } from '../../features/checkout/mockCheckout.js'
import { resetMockTickets } from '../../features/tickets/mockTickets.js'
import { resetMockOrders } from '../../features/orders/mockOrders.js'
import { resetMockCheckIn } from '../../features/checkin/mockCheckin.js'

const FIND_OPTIONS = { timeout: 4000 }

beforeEach(() => {
  window.history.replaceState(null, '', '/events')
  clearMockSession()
  resetMockAuth()
  resetMockEvents()
  resetMockTicketTiers()
  resetMockCheckout()
  resetMockTickets()
  resetMockOrders()
  resetMockCheckIn()
})

afterEach(() => {
  cleanup()
  window.history.replaceState(null, '', '/')
})

test('BrowserRouter navigation focuses the destination main landmark', async () => {
  render(
    createElement(
      AppProviders,
      null,
      createElement(AppRouter),
    ),
  )

  const rooftopLink = await screen.findByRole(
    'link',
    { name: 'Rooftop Sessions' },
    FIND_OPTIONS,
  )
  fireEvent.click(rooftopLink)

  await waitFor(() => {
    assert.equal(
      window.location.pathname,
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
  assert.equal(document.activeElement?.id, 'main-content')
})

test('BrowserRouter renders nested protected routes after deep-link login', async () => {
  window.history.replaceState(null, '', '/app/tickets')
  render(
    createElement(
      AppProviders,
      null,
      createElement(AppRouter),
    ),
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

  await waitFor(() => {
    assert.equal(window.location.pathname, '/app/tickets')
  })

  assert.ok(
    await screen.findByRole(
      'heading',
      { level: 1, name: 'Ticket wallet' },
      FIND_OPTIONS,
    ),
  )
  assert.ok(
    (await screen.findAllByText('Rooftop Sessions', {}, FIND_OPTIONS)).length > 0,
  )
  assert.equal(document.activeElement?.id, 'main-content')
})

test('public and error routes expose a skip link and a focusable main landmark', async () => {
  window.history.replaceState(null, '', '/')
  render(
    createElement(
      AppProviders,
      null,
      createElement(AppRouter),
    ),
  )

  assert.ok(
    await screen.findByRole('link', { name: 'Skip to main content' }, FIND_OPTIONS),
  )
  assert.equal(document.getElementById('main-content')?.tagName, 'MAIN')
  assert.equal(document.getElementById('main-content')?.getAttribute('tabindex'), '-1')
})

test('unknown routes render a focusable main landmark and a skip link', async () => {
  window.history.replaceState(null, '', '/does-not-exist')
  render(
    createElement(
      AppProviders,
      null,
      createElement(AppRouter),
    ),
  )

  assert.ok(
    await screen.findByRole('heading', { level: 1, name: 'Page not found' }, FIND_OPTIONS),
  )
  assert.ok(
    screen.getByRole('link', { name: 'Skip to main content' }),
  )
  assert.equal(document.getElementById('main-content')?.tagName, 'MAIN')
})
