/**
 * DOM tests — Public event discovery and event details (issue #278)
 *
 * Coverage:
 *   WF-01 List page
 *     - Loading indicator while fetching
 *     - Page heading present
 *     - Published event title, start/end date-time, and venue rendered independently
 *     - Venue address rendered
 *     - Event card "View event details" link uses exact eventId path
 *     - Event title link uses exact eventId path
 *     - Empty state (no published events)
 *     - Published-only: draft event absent after page is fully loaded
 *     - Published-only: cancelled event absent after page is fully loaded
 *     - Newly-published event appears
 *     - Error state with role="alert" and retry button
 *     - Retry recovers to the loaded list
 *     - Absence of search, category-filter, and invented price controls
 *     - "Published events" list landmark present
 *
 *   WF-02 Detail page
 *     - Loading indicator while fetching
 *     - Event title as h1
 *     - Venue name and address rendered independently
 *     - Start/end time <time> elements with dateTime attributes
 *     - "About this event" heading
 *     - "Choose tickets" link uses exact /events/:id/checkout path
 *     - "Sign in" link uses exact /login path
 *     - Back link uses exact /events path
 *     - 404 unavailable state: heading, back link, no retry button, no alert role
 *     - Retryable error: role="alert", h1 heading, Try again button
 *     - Retry recovers to the loaded detail view
 *     - Absence of quantity controls, invented prices, category selectors
 *     - Internal fields (organizationId, PUBLISHED) not rendered
 *
 * Mocking strategy:
 *   The list page and detail page both use the shared mock event store
 *   (mockPublicEvents.js → mockEvents.js).  For retryable error scenarios
 *   the underlying getPublicEvent / listPublicEvents functions are replaced
 *   with vi.mock / vi.spyOn so the hook receives a non-404 error.
 */
import { afterEach, beforeEach, test, vi } from 'vitest'
import assert from 'node:assert/strict'
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor as waitForBase,
} from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router'
import {
  cancelOrganizationEvent,
  publishOrganizationEvent,
  resetMockEvents,
} from '../events/mockEvents.js'
import * as mockPublicEventsModule from './mockPublicEvents.js'
import { PublicEventListPage } from './PublicEventListPage.jsx'
import { PublicEventDetailPage } from './PublicEventDetailPage.jsx'

// ---------------------------------------------------------------------------
// Mock data constants — values taken from the shared in-memory event store
// (see mockPublicEvents.test.js for authoritative assertions on these values)
// ---------------------------------------------------------------------------
const OWNER_ID           = 'mock-user-2'
const NAIROBI_ORG_ID     = 'org-nairobi-live'
const DRAFT_EVENT_ID     = 'evt-nairobi-sound-night'
const PUBLISHED_EVENT_ID = 'evt-rooftop-sessions'
const PUBLISHED_TITLE    = 'Rooftop Sessions'
const PUBLISHED_VENUE    = 'Sarova Panafric Rooftop'
const PUBLISHED_ADDRESS  = 'Kenyatta Avenue, Nairobi'
const PUBLISHED_STARTS_AT = '2027-05-15T16:00:00.000Z'
const PUBLISHED_ENDS_AT   = '2027-05-15T21:00:00.000Z'

const UI_TIMEOUT = { timeout: 4000 }

function waitFor(callback) {
  return waitForBase(callback, UI_TIMEOUT)
}

// ---------------------------------------------------------------------------
// Render helpers
// ---------------------------------------------------------------------------

function renderListPage() {
  return render(
    <MemoryRouter initialEntries={['/events']}>
      <Routes>
        <Route path="/events" element={<PublicEventListPage />} />
        <Route path="/events/:eventId" element={<PublicEventDetailPage />} />
      </Routes>
    </MemoryRouter>,
  )
}

function renderDetailPage(eventId) {
  return render(
    <MemoryRouter initialEntries={[`/events/${eventId}`]}>
      <Routes>
        <Route path="/events/:eventId" element={<PublicEventDetailPage />} />
        <Route path="/events"          element={<div>Events list</div>} />
        <Route path="/login"           element={<div>Login</div>} />
        <Route
          path={`/events/${eventId}/checkout`}
          element={<div>Checkout</div>}
        />
      </Routes>
    </MemoryRouter>,
  )
}

// ---------------------------------------------------------------------------
// Setup / teardown
// ---------------------------------------------------------------------------

beforeEach(() => {
  resetMockEvents()
  vi.restoreAllMocks()
})

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

// ===========================================================================
// WF-01 — Public Event List Page
// ===========================================================================

test('list page shows a loading indicator while events are fetched', () => {
  renderListPage()

  assert.ok(screen.getByRole('status', { name: /loading/i }))
})

test('list page renders the page heading', async () => {
  renderListPage()

  await waitFor(() => {
    assert.ok(screen.getByRole('heading', { level: 1, name: /discover events/i }))
  })
})

test('list page renders published event title once loaded', async () => {
  renderListPage()

  await waitFor(() => {
    assert.ok(screen.getByText(PUBLISHED_TITLE))
  })
})

test('list page renders event venue name independently', async () => {
  renderListPage()

  await waitFor(() => {
    // Venue name is in its own span — query it directly
    assert.ok(screen.getByText(PUBLISHED_VENUE))
  })
})

test('list page renders event start and end date/time independently', async () => {
  renderListPage()

  await waitFor(() => {
    const timeElements = document.querySelectorAll('time')
    assert.equal(timeElements.length, 2, 'Expected start and end <time> elements')
    assert.equal(timeElements[0].getAttribute('dateTime'), PUBLISHED_STARTS_AT)
    assert.equal(timeElements[1].getAttribute('dateTime'), PUBLISHED_ENDS_AT)
    assert.ok(timeElements[0].textContent.trim().length > 0)
    assert.ok(timeElements[1].textContent.trim().length > 0)
    assert.notEqual(timeElements[0].textContent.trim(), 'Date not set')
    assert.notEqual(timeElements[1].textContent.trim(), 'Date not set')
  })
})

test('list page renders event venue address independently', async () => {
  renderListPage()

  await waitFor(() => {
    assert.ok(screen.getByText(new RegExp(PUBLISHED_ADDRESS, 'i')))
  })
})

test('list page "View event details" link uses the exact event-detail path', async () => {
  renderListPage()

  await waitFor(() => {
    const links = screen.getAllByRole('link', { name: /view event details/i })
    assert.ok(links.length >= 1)
    assert.equal(
      links[0].getAttribute('href'),
      `/events/${PUBLISHED_EVENT_ID}`,
      `Expected href to be /events/${PUBLISHED_EVENT_ID}`,
    )
  })
})

test('list page event title link uses the exact event-detail path', async () => {
  renderListPage()

  await waitFor(() => {
    const link = screen.getByRole('link', { name: PUBLISHED_TITLE })
    assert.equal(link.getAttribute('href'), `/events/${PUBLISHED_EVENT_ID}`)
  })
})

test('list page event card title navigates to the event detail page', async () => {
  renderListPage()

  await waitFor(() => {
    assert.ok(screen.getByRole('link', { name: PUBLISHED_TITLE }))
  })

  fireEvent.click(screen.getByRole('link', { name: PUBLISHED_TITLE }))

  await waitFor(() => {
    assert.ok(screen.getByRole('heading', { level: 1, name: PUBLISHED_TITLE }))
  })
})

test('list page shows empty state when no events are published', async () => {
  await cancelOrganizationEvent(OWNER_ID, NAIROBI_ORG_ID, PUBLISHED_EVENT_ID, {
    delayMs: 0,
  })

  renderListPage()

  await waitFor(() => {
    assert.ok(screen.getByText(/no published events/i))
    assert.ok(screen.getByRole('link', { name: /back to home/i }))
  })
})

test('list page does not show draft events once fully loaded', async () => {
  renderListPage()

  // Wait for a published event to render so the loading state has ended
  await waitFor(() => {
    assert.ok(screen.getByText(PUBLISHED_TITLE))
  })

  assert.equal(
    screen.queryByText('Nairobi Sound Night'),
    null,
    'Draft event title must not appear in the public list',
  )
})

test('list page does not show cancelled events once fully loaded', async () => {
  // Publish the draft event first so the page is not empty, then cancel it
  await publishOrganizationEvent(OWNER_ID, NAIROBI_ORG_ID, DRAFT_EVENT_ID, {
    delayMs: 0,
  })
  await cancelOrganizationEvent(OWNER_ID, NAIROBI_ORG_ID, DRAFT_EVENT_ID, {
    delayMs: 0,
  })

  renderListPage()

  await waitFor(() => {
    // Rooftop Sessions is still published and must appear
    assert.ok(screen.getByText(PUBLISHED_TITLE))
  })

  assert.equal(
    screen.queryByText('Nairobi Sound Night'),
    null,
    'Cancelled event must not appear in the public list',
  )
})

test('list page newly published event appears after a publish action', async () => {
  await publishOrganizationEvent(OWNER_ID, NAIROBI_ORG_ID, DRAFT_EVENT_ID, {
    delayMs: 0,
  })

  renderListPage()

  await waitFor(() => {
    assert.ok(screen.getByText(PUBLISHED_TITLE))
    assert.ok(screen.getByText('Nairobi Sound Night'))
  })
})

test('list page shows error alert with retry button on service failure', async () => {
  // Simulate a non-404 retryable error from listPublicEvents
  vi.spyOn(mockPublicEventsModule, 'listPublicEvents').mockRejectedValue(
    new Error('Network request failed'),
  )

  renderListPage()

  await waitFor(() => {
    assert.ok(
      screen.getByRole('alert'),
      'Error state must have role="alert"',
    )
    assert.ok(screen.getByRole('button', { name: /try again/i }))
  })
})

test('list page retry recovers to the loaded event list', async () => {
  let callCount = 0
  const original = mockPublicEventsModule.listPublicEvents

  vi.spyOn(mockPublicEventsModule, 'listPublicEvents').mockImplementation(
    async (options) => {
      callCount += 1
      if (callCount === 1) {
        throw new Error('Temporary failure')
      }
      // Second call: delegate to the real implementation
      return original(options)
    },
  )

  renderListPage()

  // Wait for the error state
  await waitFor(() => {
    assert.ok(screen.getByRole('alert'))
  })

  // Click retry
  fireEvent.click(screen.getByRole('button', { name: /try again/i }))

  // The event list should now load successfully
  await waitFor(() => {
    assert.ok(screen.getByText(PUBLISHED_TITLE))
    assert.equal(screen.queryByRole('alert'), null)
  })
})

test('list page has a "Published events" list landmark', async () => {
  renderListPage()

  await waitFor(() => {
    assert.ok(screen.getByRole('list', { name: /published events/i }))
  })
})

test('list page does not render search, category filter, or invented price controls', async () => {
  renderListPage()

  await waitFor(() => {
    assert.ok(screen.getByText(PUBLISHED_TITLE))
  })

  assert.equal(
    screen.queryByRole('searchbox'),
    null,
    'No search box should be rendered',
  )
  assert.equal(
    screen.queryByRole('combobox'),
    null,
    'No category filter control should be rendered',
  )
  assert.equal(
    screen.queryByText(/categor/i),
    null,
    'No invented category text should appear',
  )
  assert.equal(
    screen.queryByText(/from kes/i),
    null,
    'No invented price text should appear',
  )
  assert.equal(
    screen.queryByRole('button'),
    null,
    'No search, filter, or sort button should be rendered',
  )
})

// ===========================================================================
// WF-02 — Public Event Detail Page
// ===========================================================================

test('detail page shows a loading indicator while the event is fetched', () => {
  renderDetailPage(PUBLISHED_EVENT_ID)

  assert.ok(screen.getByRole('status', { name: /loading/i }))
})

test('detail page renders the event title as an h1 heading when loaded', async () => {
  renderDetailPage(PUBLISHED_EVENT_ID)

  await waitFor(() => {
    assert.ok(screen.getByRole('heading', { level: 1, name: PUBLISHED_TITLE }))
  })
})

test('detail page renders venue name independently', async () => {
  renderDetailPage(PUBLISHED_EVENT_ID)

  await waitFor(() => {
    assert.ok(screen.getByText(PUBLISHED_VENUE))
  })
})

test('detail page renders venue address independently', async () => {
  renderDetailPage(PUBLISHED_EVENT_ID)

  await waitFor(() => {
    assert.ok(screen.getByText(new RegExp(PUBLISHED_ADDRESS, 'i')))
  })
})

test('detail page renders formatted start and end times in <time> elements with dateTime', async () => {
  renderDetailPage(PUBLISHED_EVENT_ID)

  await waitFor(() => {
    const timeElements = document.querySelectorAll('time')
    assert.equal(timeElements.length, 2, 'Expected start and end <time> elements')
    assert.equal(timeElements[0].getAttribute('dateTime'), PUBLISHED_STARTS_AT)
    assert.equal(timeElements[1].getAttribute('dateTime'), PUBLISHED_ENDS_AT)
    for (const el of timeElements) {
      assert.ok(el.textContent.trim().length > 0)
      assert.notEqual(el.textContent.trim(), 'Date not set')
    }
  })
})

test('detail page renders an "About this event" heading', async () => {
  renderDetailPage(PUBLISHED_EVENT_ID)

  await waitFor(() => {
    assert.ok(screen.getByRole('heading', { name: /about this event/i }))
  })
})

test('detail page "Choose tickets" link uses the exact checkout path', async () => {
  renderDetailPage(PUBLISHED_EVENT_ID)

  await waitFor(() => {
    const link = screen.getByRole('link', { name: /choose tickets/i })
    assert.equal(
      link.getAttribute('href'),
      `/events/${PUBLISHED_EVENT_ID}/checkout`,
    )
  })
})

test('detail page "Sign in" link uses the exact /login path', async () => {
  renderDetailPage(PUBLISHED_EVENT_ID)

  await waitFor(() => {
    const link = screen.getByRole('link', { name: /sign in/i })
    assert.equal(link.getAttribute('href'), '/login')
  })
})

test('detail page persistent back link uses the exact /events path', async () => {
  renderDetailPage(PUBLISHED_EVENT_ID)

  // The back link is rendered before the content loads — assert immediately
  const backLink = screen.getByRole('link', { name: /back to all events/i })
  assert.equal(backLink.getAttribute('href'), '/events')
})

test('detail page 404 unavailable state renders heading and back link, no alert role', async () => {
  renderDetailPage(DRAFT_EVENT_ID)

  await waitFor(() => {
    assert.ok(screen.getByText(/event not available/i))
  })

  // 404 must NOT use role="alert" (it is permanent, not an error to retry)
  assert.equal(
    screen.queryByRole('alert'),
    null,
    'Unavailable (404) state must not use role="alert"',
  )

  // Both persistent back link and the in-card back link point to /events
  const backLinks = screen.getAllByRole('link', { name: /back to all events/i })
  assert.ok(backLinks.length >= 1)
  assert.ok(
    backLinks.every((l) => l.getAttribute('href') === '/events'),
    'All "Back to all events" links must point to /events',
  )
})

test('detail page 404 state does not render a retry button', async () => {
  renderDetailPage(DRAFT_EVENT_ID)

  await waitFor(() => {
    assert.ok(screen.getByText(/event not available/i))
  })

  assert.equal(
    screen.queryByRole('button', { name: /try again/i }),
    null,
    '404 state must not show a retry button',
  )
})

test('detail page retryable error renders role="alert", h1 heading, and Try again button', async () => {
  // Simulate a non-404 error (e.g. network failure, 500) using vi.spyOn.
  // The hook catches any rejection from getPublicEvent and sets status='error'
  // with error.status undefined — the component treats this as a retryable error.
  vi.spyOn(mockPublicEventsModule, 'getPublicEvent').mockRejectedValue(
    new Error('Internal server error'),
  )

  renderDetailPage(PUBLISHED_EVENT_ID)

  await waitFor(() => {
    assert.ok(
      screen.getByRole('alert'),
      'Retryable error state must expose role="alert"',
    )
    assert.ok(
      screen.getByRole('heading', { level: 1, name: /unable to load this event/i }),
      'Retryable error must have a semantic h1 heading',
    )
    assert.ok(
      screen.getByRole('button', { name: /try again/i }),
      'Retryable error must show a Try again button',
    )
  })
})

test('detail page retry recovers from a retryable error to the loaded event view', async () => {
  let callCount = 0
  const original = mockPublicEventsModule.getPublicEvent

  vi.spyOn(mockPublicEventsModule, 'getPublicEvent').mockImplementation(
    async (eventId, options) => {
      callCount += 1
      if (callCount === 1) {
        throw new Error('Temporary server error')
      }
      return original(eventId, options)
    },
  )

  renderDetailPage(PUBLISHED_EVENT_ID)

  // First load fails — error state appears
  await waitFor(() => {
    assert.ok(screen.getByRole('alert'))
  })

  // Click Try again
  fireEvent.click(screen.getByRole('button', { name: /try again/i }))

  // Second call succeeds — the event title must appear
  await waitFor(() => {
    assert.ok(screen.getByRole('heading', { level: 1, name: PUBLISHED_TITLE }))
    assert.equal(screen.queryByRole('alert'), null)
  })
})

test('detail page does not show category selector, quantity controls, or invented prices', async () => {
  renderDetailPage(PUBLISHED_EVENT_ID)

  await waitFor(() => {
    assert.ok(screen.getByRole('heading', { level: 1, name: PUBLISHED_TITLE }))
  })

  assert.equal(
    screen.queryByRole('spinbutton'),
    null,
    'No quantity spinbutton should be present',
  )
  assert.equal(
    screen.queryByText(/kes/i),
    null,
    'No invented price text should appear',
  )
  assert.equal(
    screen.queryByRole('combobox'),
    null,
    'No category select control should be present',
  )
})

test('detail page does not expose internal fields like organizationId or status', async () => {
  renderDetailPage(PUBLISHED_EVENT_ID)

  await waitFor(() => {
    assert.ok(screen.getByRole('heading', { level: 1, name: PUBLISHED_TITLE }))
  })

  assert.ok(
    !document.body.textContent.includes('organizationId'),
    'organizationId must not appear in the rendered output',
  )
  assert.ok(
    !document.body.textContent.includes('PUBLISHED'),
    'Raw status value must not appear in the rendered output',
  )
})
