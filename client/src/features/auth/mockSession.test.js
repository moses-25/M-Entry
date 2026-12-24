import test from 'node:test'
import assert from 'node:assert/strict'
import { AuthServiceError } from './mockAuth.js'
import {
  MOCK_SESSION_TTL_MS,
  clearMockSession,
  createMockSession,
  getMockSession,
  restoreMockSession,
} from './mockSession.js'

const USER = {
  userId: 'mock-user-1',
  firstName: 'Amina',
  lastName: 'Otieno',
  email: 'amina@example.com',
  phoneNumber: '+254700000000',
  accountStatus: 'ACTIVE',
  roles: ['ATTENDEE'],
}

test.beforeEach(() => {
  clearMockSession()
})

test('createMockSession stores an expiring in-memory session for the user', () => {
  const session = createMockSession(USER, { now: 1_000, ttlMs: 5_000 })

  assert.equal(session.user.email, USER.email)
  assert.deepEqual(session.user.roles, ['ATTENDEE'])
  assert.equal(session.createdAt, 1_000)
  assert.equal(session.expiresAt, 6_000)
  assert.equal(getMockSession({ now: 2_000 }).user.email, USER.email)
})

test('getMockSession returns null when no session exists', () => {
  assert.equal(getMockSession(), null)
})

test('getMockSession rejects and clears an expired session', () => {
  createMockSession(USER, { now: 1_000, ttlMs: 1_000 })

  assert.throws(
    () => getMockSession({ now: 2_000 }),
    (error) => {
      assert.ok(error instanceof AuthServiceError)
      assert.equal(error.code, 'session_expired')
      assert.equal(error.status, 401)
      return true
    },
  )

  assert.equal(getMockSession(), null)
})

test('restoreMockSession waits before restoring the current session', async () => {
  createMockSession(USER, { now: 1_000 })

  const restored = await restoreMockSession({ now: 2_000, delayMs: 0 })

  assert.equal(restored.user.email, USER.email)
  assert.equal(restored.expiresAt, 1_000 + MOCK_SESSION_TTL_MS)
})

test('restoreMockSession restores null when no session exists', async () => {
  assert.equal(await restoreMockSession({ delayMs: 0 }), null)
})

test('clearMockSession removes the active session', () => {
  createMockSession(USER)
  clearMockSession()

  assert.equal(getMockSession(), null)
})

test('sessions use a 30 minute default lifetime', () => {
  const session = createMockSession(USER, { now: 10_000 })

  assert.equal(session.expiresAt, 10_000 + MOCK_SESSION_TTL_MS)
  assert.equal(MOCK_SESSION_TTL_MS, 1_800_000)
})
