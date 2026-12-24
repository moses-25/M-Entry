import { test } from 'vitest'
import assert from 'node:assert/strict'
import { matchRoutes } from 'react-router'
import { routes } from './routes.jsx'

function match(pathname) {
  return matchRoutes(routes, pathname) ?? []
}

test('public discovery and checkout routes match their deep links', () => {
  assert.equal(match('/')[0].route.path, '/')
  assert.equal(match('/events')[0].route.path, '/events')

  const detail = match('/events/evt-rooftop-sessions')
  assert.equal(detail[0].route.path, '/events/:eventId')
  assert.equal(detail[0].params.eventId, 'evt-rooftop-sessions')

  const checkout = match('/events/evt-rooftop-sessions/checkout')
  assert.equal(checkout[0].route.path, '/events/:eventId/checkout')
  assert.equal(checkout[0].params.eventId, 'evt-rooftop-sessions')
})

test('protected workspace routes preserve nested deep links', () => {
  for (const pathname of [
    '/app',
    '/app/tickets',
    '/app/tickets/tkt-wallet-1001',
    '/app/check-in',
    '/app/check-in/evt-rooftop-sessions',
    '/app/events',
    '/app/events/new',
    '/app/events/evt-rooftop-sessions',
    '/app/events/evt-rooftop-sessions/edit',
    '/app/events/evt-rooftop-sessions/ticket-tiers',
    '/app/orders',
  ]) {
    const matched = match(pathname)
    assert.ok(matched.length > 0, `${pathname} should match a route`)
    assert.equal(
      matched[0].route.path,
      '/app',
      `${pathname} should remain under /app`,
    )
    assert.notEqual(
      matched[matched.length - 1].route.path,
      '*',
      `${pathname} should not fall through to not-found`,
    )
  }

  const checkInDetail = match('/app/check-in/evt-rooftop-sessions')
  assert.equal(
    checkInDetail[checkInDetail.length - 1].route.path,
    'check-in/:eventId',
  )
  assert.equal(
    checkInDetail[checkInDetail.length - 1].params.eventId,
    'evt-rooftop-sessions',
  )
})

test('unknown paths are handled by the not-found route', () => {
  const matched = match('/not-a-real-route')
  assert.equal(matched.length, 1)
  assert.equal(matched[0].route.path, '*')
})
