import { AuthServiceError } from './mockAuth.js'

export const MOCK_SESSION_TTL_MS = 30 * 60 * 1000
const DEFAULT_RESTORE_DELAY_MS = 250

let currentSession = null

function wait(delayMs) {
  return new Promise((resolve) => {
    setTimeout(resolve, delayMs)
  })
}

function cloneSession(session) {
  return {
    ...session,
    user: {
      ...session.user,
      roles: Array.isArray(session.user.roles)
        ? [...session.user.roles]
        : [],
    },
  }
}

export function createMockSession(user, options = {}) {
  const now = options.now ?? Date.now()
  const ttlMs = options.ttlMs ?? MOCK_SESSION_TTL_MS
  if (!Number.isFinite(ttlMs) || ttlMs <= 0) {
    throw new TypeError('Mock session TTL must be a positive number of milliseconds')
  }

  currentSession = {
    user: cloneSession({ user }).user,
    createdAt: now,
    expiresAt: now + ttlMs,
  }

  return cloneSession(currentSession)
}

export function getMockSession(options = {}) {
  const now = options.now ?? Date.now()
  if (!currentSession) {
    return null
  }
  if (currentSession.expiresAt <= now) {
    currentSession = null
    throw new AuthServiceError(
      'Your session has expired. Please sign in again.',
      {
        code: 'session_expired',
        status: 401,
      },
    )
  }

  return cloneSession(currentSession)
}

export async function restoreMockSession(options = {}) {
  const delayMs = options.delayMs ?? DEFAULT_RESTORE_DELAY_MS
  await wait(delayMs)
  return getMockSession(options)
}

export function clearMockSession() {
  currentSession = null
}
