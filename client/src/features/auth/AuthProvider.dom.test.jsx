import { createElement, useEffect } from 'react'
import { afterEach, beforeEach, test, vi } from 'vitest'
import assert from 'node:assert/strict'
import { act, cleanup, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router'
import { API_UNAUTHORIZED_EVENT } from '../../api/index.js'
import { AuthProvider } from './AuthProvider.jsx'
import { ProtectedRoute } from './ProtectedRoute.jsx'
import { useAuth } from './useAuth.js'
import {
  AuthServiceError,
  login as loginRequest,
} from './mockAuth.js'
import {
  clearMockSession,
  createMockSession,
  getMockSession,
  restoreMockSession,
} from './mockSession.js'

vi.mock('./mockAuth.js', async (importOriginal) => {
  const actual = await importOriginal()
  return {
    ...actual,
    login: vi.fn(),
  }
})

vi.mock('./mockSession.js', async (importOriginal) => {
  const actual = await importOriginal()
  return {
    ...actual,
    restoreMockSession: vi.fn(),
  }
})

const USER_A = {
  userId: 'user-a',
  firstName: 'Amina',
  lastName: 'Otieno',
  email: 'amina@example.com',
  phoneNumber: '+254700000001',
  accountStatus: 'ACTIVE',
  roles: ['ATTENDEE'],
}

const USER_B = {
  userId: 'user-b',
  firstName: 'Grace',
  lastName: 'Wanjiku',
  email: 'grace@example.com',
  phoneNumber: '+254700000002',
  accountStatus: 'ACTIVE',
  roles: ['ORGANIZER'],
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

function loginResult(user) {
  return {
    authMode: 'mock',
    user,
  }
}

function AuthProbe({ authRef }) {
  const auth = useAuth()

  useEffect(() => {
    authRef.current = auth
  }, [auth, authRef])

  return (
    <div>
      <p data-testid="auth-status">{auth.status}</p>
      <p data-testid="auth-user">{auth.user?.email ?? ''}</p>
      <p data-testid="auth-notice">{auth.sessionNotice?.message ?? ''}</p>
      <p data-testid="auth-notice-type">{auth.sessionNotice?.type ?? ''}</p>
    </div>
  )
}

function renderAuth() {
  const authRef = { current: null }
  render(
    createElement(
      AuthProvider,
      null,
      createElement(AuthProbe, { authRef }),
    ),
  )
  return {
    get auth() {
      return authRef.current
    },
  }
}

function readAuthState() {
  return {
    status: screen.getByTestId('auth-status').textContent,
    user: screen.getByTestId('auth-user').textContent,
    notice: screen.getByTestId('auth-notice').textContent,
    noticeType: screen.getByTestId('auth-notice-type').textContent,
  }
}

async function waitForStatus(status) {
  await waitFor(() => {
    assert.equal(screen.getByTestId('auth-status').textContent, status)
  })
}

beforeEach(() => {
  clearMockSession()
  loginRequest.mockReset()
  restoreMockSession.mockReset()
  restoreMockSession.mockResolvedValue(null)
})

afterEach(() => {
  cleanup()
  vi.useRealTimers()
  clearMockSession()
})

test('a delayed login success cannot re-authenticate after logout', async () => {
  const view = renderAuth()
  await waitForStatus('unauthenticated')

  const pendingLogin = createDeferred()
  loginRequest.mockReturnValueOnce(pendingLogin.promise)

  let loginPromise
  act(() => {
    loginPromise = view.auth.login({
      email: USER_A.email,
      password: 'DemoPass123!',
    })
  })

  assert.equal(loginRequest.mock.calls.length, 1)

  act(() => {
    view.auth.logout()
  })

  assert.deepEqual(readAuthState(), {
    status: 'unauthenticated',
    user: '',
    notice: 'You have been signed out.',
    noticeType: 'info',
  })
  assert.equal(getMockSession(), null)

  await act(async () => {
    pendingLogin.resolve(loginResult(USER_A))
    await loginPromise
  })

  assert.deepEqual(readAuthState(), {
    status: 'unauthenticated',
    user: '',
    notice: 'You have been signed out.',
    noticeType: 'info',
  })
  assert.equal(getMockSession(), null)
})

test('a delayed login failure after logout leaves the signed-out state intact', async () => {
  const view = renderAuth()
  await waitForStatus('unauthenticated')

  const pendingLogin = createDeferred()
  loginRequest.mockReturnValueOnce(pendingLogin.promise)

  let loginPromise
  act(() => {
    loginPromise = view.auth.login({
      email: USER_A.email,
      password: 'wrong-password',
    })
  })
  act(() => {
    view.auth.logout()
  })

  await act(async () => {
    pendingLogin.reject(
      new AuthServiceError('Email or password is incorrect.', {
        code: 'invalid_credentials',
      }),
    )
    await loginPromise.catch(() => {})
  })

  assert.deepEqual(readAuthState(), {
    status: 'unauthenticated',
    user: '',
    notice: 'You have been signed out.',
    noticeType: 'info',
  })
  assert.equal(getMockSession(), null)
})

test('a delayed login success cannot re-authenticate after session expiry', async () => {
  vi.useFakeTimers()
  const session = createMockSession(USER_A, { ttlMs: 1000 })
  const restoreRequest = createDeferred()
  restoreMockSession.mockReturnValueOnce(restoreRequest.promise)

  const view = renderAuth()
  assert.equal(readAuthState().status, 'initializing')

  await act(async () => {
    restoreRequest.resolve(session)
    await restoreRequest.promise
  })
  assert.equal(readAuthState().status, 'authenticated')
  assert.equal(readAuthState().user, USER_A.email)

  const pendingLogin = createDeferred()
  loginRequest.mockReturnValueOnce(pendingLogin.promise)

  let loginPromise
  act(() => {
    loginPromise = view.auth.login({
      email: USER_B.email,
      password: 'DemoPass123!',
    })
  })

  act(() => {
    vi.advanceTimersByTime(1000)
  })

  assert.deepEqual(readAuthState(), {
    status: 'unauthenticated',
    user: '',
    notice: 'Your session has expired. Please sign in again.',
    noticeType: 'error',
  })
  assert.equal(getMockSession(), null)

  await act(async () => {
    pendingLogin.resolve(loginResult(USER_B))
    await loginPromise
  })

  assert.deepEqual(readAuthState(), {
    status: 'unauthenticated',
    user: '',
    notice: 'Your session has expired. Please sign in again.',
    noticeType: 'error',
  })
  assert.equal(getMockSession(), null)
})

test('an unauthorized response invalidates an authenticated session while login is pending', async () => {
  const session = createMockSession(USER_A)
  restoreMockSession.mockResolvedValueOnce(session)

  const view = renderAuth()
  await waitForStatus('authenticated')

  const pendingLogin = createDeferred()
  loginRequest.mockReturnValueOnce(pendingLogin.promise)

  let loginPromise
  act(() => {
    loginPromise = view.auth.login({
      email: USER_B.email,
      password: 'DemoPass123!',
    })
  })

  act(() => {
    window.dispatchEvent(new CustomEvent(API_UNAUTHORIZED_EVENT))
  })

  assert.deepEqual(readAuthState(), {
    status: 'unauthenticated',
    user: '',
    notice: 'Your session is no longer valid. Please sign in again.',
    noticeType: 'error',
  })
  assert.equal(getMockSession(), null)

  await act(async () => {
    pendingLogin.resolve(loginResult(USER_B))
    await loginPromise
  })

  assert.deepEqual(readAuthState(), {
    status: 'unauthenticated',
    user: '',
    notice: 'Your session is no longer valid. Please sign in again.',
    noticeType: 'error',
  })
  assert.equal(getMockSession(), null)
})

test('an unauthorized response invalidates a pending login from an unauthenticated session', async () => {
  const view = renderAuth()
  await waitForStatus('unauthenticated')

  const pendingLogin = createDeferred()
  loginRequest.mockReturnValueOnce(pendingLogin.promise)

  let loginPromise
  act(() => {
    loginPromise = view.auth.login({
      email: USER_A.email,
      password: 'DemoPass123!',
    })
  })

  act(() => {
    window.dispatchEvent(new CustomEvent(API_UNAUTHORIZED_EVENT))
  })

  assert.deepEqual(readAuthState(), {
    status: 'unauthenticated',
    user: '',
    notice: 'Your session is no longer valid. Please sign in again.',
    noticeType: 'error',
  })

  await act(async () => {
    pendingLogin.resolve(loginResult(USER_A))
    await loginPromise
  })

  assert.deepEqual(readAuthState(), {
    status: 'unauthenticated',
    user: '',
    notice: 'Your session is no longer valid. Please sign in again.',
    noticeType: 'error',
  })
  assert.equal(getMockSession(), null)
})

test('an older overlapping login success is ignored while a newer login is pending', async () => {
  const view = renderAuth()
  await waitForStatus('unauthenticated')

  const olderLogin = createDeferred()
  const newerLogin = createDeferred()
  loginRequest
    .mockReturnValueOnce(olderLogin.promise)
    .mockReturnValueOnce(newerLogin.promise)

  let olderPromise
  let newerPromise
  act(() => {
    olderPromise = view.auth.login({
      email: USER_A.email,
      password: 'DemoPass123!',
    })
    newerPromise = view.auth.login({
      email: USER_B.email,
      password: 'DemoPass123!',
    })
  })

  await act(async () => {
    olderLogin.resolve(loginResult(USER_A))
    await olderPromise
  })

  assert.deepEqual(readAuthState(), {
    status: 'unauthenticated',
    user: '',
    notice: '',
    noticeType: '',
  })
  assert.equal(getMockSession(), null)

  await act(async () => {
    newerLogin.resolve(loginResult(USER_B))
    await newerPromise
  })

  assert.deepEqual(readAuthState(), {
    status: 'authenticated',
    user: USER_B.email,
    notice: '',
    noticeType: '',
  })
  assert.equal(getMockSession().user.email, USER_B.email)
})

test('an older overlapping login success cannot overwrite a newer valid session', async () => {
  const view = renderAuth()
  await waitForStatus('unauthenticated')

  const olderLogin = createDeferred()
  const newerLogin = createDeferred()
  loginRequest
    .mockReturnValueOnce(olderLogin.promise)
    .mockReturnValueOnce(newerLogin.promise)

  let olderPromise
  let newerPromise
  act(() => {
    olderPromise = view.auth.login({
      email: USER_A.email,
      password: 'DemoPass123!',
    })
    newerPromise = view.auth.login({
      email: USER_B.email,
      password: 'DemoPass123!',
    })
  })

  await act(async () => {
    newerLogin.resolve(loginResult(USER_B))
    await newerPromise
  })
  assert.equal(readAuthState().user, USER_B.email)
  assert.equal(getMockSession().user.email, USER_B.email)

  await act(async () => {
    olderLogin.resolve(loginResult(USER_A))
    await olderPromise
  })

  assert.deepEqual(readAuthState(), {
    status: 'authenticated',
    user: USER_B.email,
    notice: '',
    noticeType: '',
  })
  assert.equal(getMockSession().user.email, USER_B.email)
})

test('a newer login failure prevents an older login success from authenticating', async () => {
  const view = renderAuth()
  await waitForStatus('unauthenticated')

  const olderLogin = createDeferred()
  const newerLogin = createDeferred()
  loginRequest
    .mockReturnValueOnce(olderLogin.promise)
    .mockReturnValueOnce(newerLogin.promise)

  let olderPromise
  let newerPromise
  act(() => {
    olderPromise = view.auth.login({
      email: USER_A.email,
      password: 'DemoPass123!',
    })
    newerPromise = view.auth.login({
      email: USER_B.email,
      password: 'wrong-password',
    })
  })

  await act(async () => {
    newerLogin.reject(
      new AuthServiceError('Email or password is incorrect.', {
        code: 'invalid_credentials',
      }),
    )
    await newerPromise.catch(() => {})
  })

  assert.equal(readAuthState().status, 'unauthenticated')
  assert.equal(getMockSession(), null)

  await act(async () => {
    olderLogin.resolve(loginResult(USER_A))
    await olderPromise
  })

  assert.deepEqual(readAuthState(), {
    status: 'unauthenticated',
    user: '',
    notice: '',
    noticeType: '',
  })
  assert.equal(getMockSession(), null)
})

test('an older login failure cannot clear a newer valid session', async () => {
  const view = renderAuth()
  await waitForStatus('unauthenticated')

  const olderLogin = createDeferred()
  const newerLogin = createDeferred()
  loginRequest
    .mockReturnValueOnce(olderLogin.promise)
    .mockReturnValueOnce(newerLogin.promise)

  let olderPromise
  let newerPromise
  act(() => {
    olderPromise = view.auth.login({
      email: USER_A.email,
      password: 'DemoPass123!',
    })
    newerPromise = view.auth.login({
      email: USER_B.email,
      password: 'DemoPass123!',
    })
  })

  await act(async () => {
    newerLogin.resolve(loginResult(USER_B))
    await newerPromise
  })
  assert.equal(readAuthState().user, USER_B.email)
  assert.equal(getMockSession().user.email, USER_B.email)

  await act(async () => {
    olderLogin.reject(new Error('late failure'))
    await olderPromise.catch(() => {})
  })

  assert.deepEqual(readAuthState(), {
    status: 'authenticated',
    user: USER_B.email,
    notice: '',
    noticeType: '',
  })
  assert.equal(getMockSession().user.email, USER_B.email)
})

test('a stale restore response cannot overwrite logout', async () => {
  const restoreRequest = createDeferred()
  restoreMockSession.mockReturnValueOnce(restoreRequest.promise)
  const view = renderAuth()

  assert.equal(readAuthState().status, 'initializing')

  act(() => {
    view.auth.logout()
  })

  await act(async () => {
    restoreRequest.resolve({
      user: USER_A,
      expiresAt: Date.now() + 60_000,
    })
    await restoreRequest.promise
  })

  assert.deepEqual(readAuthState(), {
    status: 'unauthenticated',
    user: '',
    notice: 'You have been signed out.',
    noticeType: 'info',
  })
})

test('a stale restore success cannot replace a newer login session', async () => {
  const restoreRequest = createDeferred()
  restoreMockSession.mockReturnValueOnce(restoreRequest.promise)
  loginRequest.mockResolvedValueOnce(loginResult(USER_A))
  const view = renderAuth()

  assert.equal(readAuthState().status, 'initializing')

  let loginPromise
  await act(async () => {
    loginPromise = view.auth.login({
      email: USER_A.email,
      password: 'DemoPass123!',
    })
    await loginPromise
  })
  assert.equal(readAuthState().status, 'authenticated')
  assert.equal(readAuthState().user, USER_A.email)

  await act(async () => {
    restoreRequest.resolve({
      user: USER_B,
      expiresAt: Date.now() + 60_000,
    })
    await restoreRequest.promise
  })

  assert.deepEqual(readAuthState(), {
    status: 'authenticated',
    user: USER_A.email,
    notice: '',
    noticeType: '',
  })
  assert.equal(getMockSession().user.email, USER_A.email)
})

test('a stale restore failure cannot clear a newer login session', async () => {
  const restoreRequest = createDeferred()
  restoreMockSession.mockReturnValueOnce(restoreRequest.promise)
  loginRequest.mockResolvedValueOnce(loginResult(USER_A))
  const view = renderAuth()

  assert.equal(readAuthState().status, 'initializing')

  let loginPromise
  await act(async () => {
    loginPromise = view.auth.login({
      email: USER_A.email,
      password: 'DemoPass123!',
    })
    await loginPromise
  })
  assert.equal(readAuthState().user, USER_A.email)

  await act(async () => {
    restoreRequest.reject(
      new AuthServiceError('Your session has expired. Please sign in again.', {
        code: 'session_expired',
      }),
    )
    await restoreRequest.promise.catch(() => {})
  })

  assert.deepEqual(readAuthState(), {
    status: 'authenticated',
    user: USER_A.email,
    notice: '',
    noticeType: '',
  })
  assert.equal(getMockSession().user.email, USER_A.email)
})

test('ProtectedRoute waits for authentication initialization before redirecting', async () => {
  const restoreRequest = createDeferred()
  restoreMockSession.mockReturnValueOnce(restoreRequest.promise)

  render(
    createElement(
      MemoryRouter,
      { initialEntries: ['/app'] },
      createElement(
        AuthProvider,
        null,
        createElement(
          Routes,
          null,
          createElement(Route, {
            path: '/app',
            element: createElement(
              ProtectedRoute,
              null,
              createElement('p', null, 'Protected workspace'),
            ),
          }),
          createElement(Route, {
            path: '/login',
            element: createElement('p', null, 'Login destination'),
          }),
        ),
      ),
    ),
  )

  assert.ok(screen.getByText('Checking your session…'))
  assert.equal(screen.queryByText('Protected workspace'), null)
  assert.equal(screen.queryByText('Login destination'), null)

  await act(async () => {
    restoreRequest.resolve(null)
    await restoreRequest.promise
  })

  assert.ok(await screen.findByText('Login destination'))
  assert.equal(screen.queryByText('Protected workspace'), null)
})
