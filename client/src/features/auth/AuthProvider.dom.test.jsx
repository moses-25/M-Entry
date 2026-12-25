import { Fragment, createElement, useEffect } from 'react'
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
import { MemoryRouter, Route, Routes } from 'react-router'
import { API_UNAUTHORIZED_EVENT } from '../../api/index.js'
import { AuthProvider } from './AuthProvider.jsx'
import { LoginPage } from './LoginPage.jsx'
import { ProtectedRoute } from './ProtectedRoute.jsx'
import {
  AUTH_REQUEST_SUPERSEDED_CODE,
  AuthRequestSupersededError,
} from './authContext.js'
import { useAuth } from './useAuth.js'
import {
  AuthServiceError,
  login as loginRequest,
} from './mockAuth.js'
import {
  MOCK_SESSION_TTL_MS,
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

async function captureRejection(promise) {
  try {
    await promise
    return null
  } catch (error) {
    return error
  }
}

function assertSuperseded(error) {
  assert.ok(error instanceof AuthRequestSupersededError)
  assert.equal(error.code, AUTH_REQUEST_SUPERSEDED_CODE)
}

function renderLoginPage() {
  const authRef = { current: null }
  render(
    createElement(
      MemoryRouter,
      { initialEntries: ['/login'] },
      createElement(
        AuthProvider,
        null,
        createElement(
          Routes,
          null,
          createElement(Route, {
            path: '/login',
            element: createElement(
              Fragment,
              null,
              createElement(LoginPage),
              createElement(AuthProbe, { authRef }),
            ),
          }),
          createElement(Route, {
            path: '/app',
            element: createElement('p', null, 'Workspace destination'),
          }),
        ),
      ),
    ),
  )
  return {
    get auth() {
      return authRef.current
    },
  }
}

function fillAndSubmitLogin({
  email = USER_A.email,
  password = 'DemoPass123!',
} = {}) {
  fireEvent.change(screen.getByLabelText(/Email address/), {
    target: { value: email },
  })
  fireEvent.change(screen.getByLabelText(/Password/), {
    target: { value: password },
  })
  fireEvent.click(screen.getByRole('button', { name: 'Sign in' }))
}

function captureExpiryTimers() {
  const scheduled = []
  const originalSetTimeout = globalThis.setTimeout
  const setTimeoutSpy = vi
    .spyOn(globalThis, 'setTimeout')
    .mockImplementation((callback, delay, ...args) => {
      scheduled.push({ callback, delay })
      return originalSetTimeout(callback, delay, ...args)
    })
  return {
    scheduled,
    restore() {
      setTimeoutSpy.mockRestore()
    },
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

test('a delayed login success after logout rejects as superseded and cannot re-authenticate', async () => {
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

  let loginError
  await act(async () => {
    pendingLogin.resolve(loginResult(USER_A))
    loginError = await captureRejection(loginPromise)
  })
  assertSuperseded(loginError)

  assert.deepEqual(readAuthState(), {
    status: 'unauthenticated',
    user: '',
    notice: 'You have been signed out.',
    noticeType: 'info',
  })
  assert.equal(getMockSession(), null)
})

test('a delayed login failure after logout rejects as superseded and leaves the signed-out state intact', async () => {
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

  let loginError
  await act(async () => {
    pendingLogin.reject(
      new AuthServiceError('Email or password is incorrect.', {
        code: 'invalid_credentials',
      }),
    )
    loginError = await captureRejection(loginPromise)
  })
  assertSuperseded(loginError)

  assert.deepEqual(readAuthState(), {
    status: 'unauthenticated',
    user: '',
    notice: 'You have been signed out.',
    noticeType: 'info',
  })
  assert.equal(getMockSession(), null)
})

test('a delayed login success after session expiry rejects as superseded and cannot re-authenticate', async () => {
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

  let loginError
  await act(async () => {
    pendingLogin.resolve(loginResult(USER_B))
    loginError = await captureRejection(loginPromise)
  })
  assertSuperseded(loginError)

  assert.deepEqual(readAuthState(), {
    status: 'unauthenticated',
    user: '',
    notice: 'Your session has expired. Please sign in again.',
    noticeType: 'error',
  })
  assert.equal(getMockSession(), null)
})

test('an unauthorized response invalidates an authenticated session and marks a pending login success superseded', async () => {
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

  let loginError
  await act(async () => {
    pendingLogin.resolve(loginResult(USER_B))
    loginError = await captureRejection(loginPromise)
  })
  assertSuperseded(loginError)

  assert.deepEqual(readAuthState(), {
    status: 'unauthenticated',
    user: '',
    notice: 'Your session is no longer valid. Please sign in again.',
    noticeType: 'error',
  })
  assert.equal(getMockSession(), null)
})

test('an unauthorized response invalidates a pending login from an unauthenticated session and marks its success superseded', async () => {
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

  let loginError
  await act(async () => {
    pendingLogin.resolve(loginResult(USER_A))
    loginError = await captureRejection(loginPromise)
  })
  assertSuperseded(loginError)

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

  let olderError
  await act(async () => {
    olderLogin.resolve(loginResult(USER_A))
    olderError = await captureRejection(olderPromise)
  })
  assertSuperseded(olderError)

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

  let olderError
  await act(async () => {
    olderLogin.resolve(loginResult(USER_A))
    olderError = await captureRejection(olderPromise)
  })
  assertSuperseded(olderError)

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

  let newerError
  await act(async () => {
    const rejection = new AuthServiceError('Email or password is incorrect.', {
      code: 'invalid_credentials',
    })
    newerLogin.reject(rejection)
    newerError = await captureRejection(newerPromise)
    assert.equal(newerError, rejection)
  })

  assert.equal(readAuthState().status, 'unauthenticated')
  assert.equal(getMockSession(), null)

  let olderError
  await act(async () => {
    olderLogin.resolve(loginResult(USER_A))
    olderError = await captureRejection(olderPromise)
  })
  assertSuperseded(olderError)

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

  let olderError
  await act(async () => {
    olderLogin.reject(new Error('late failure'))
    olderError = await captureRejection(olderPromise)
  })
  assertSuperseded(olderError)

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

test('a delayed login failure after an unauthorized response rejects as superseded and preserves the notice', async () => {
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
    window.dispatchEvent(new CustomEvent(API_UNAUTHORIZED_EVENT))
  })

  let loginError
  await act(async () => {
    pendingLogin.reject(
      new AuthServiceError('Email or password is incorrect.', {
        code: 'invalid_credentials',
      }),
    )
    loginError = await captureRejection(loginPromise)
  })
  assertSuperseded(loginError)

  assert.deepEqual(readAuthState(), {
    status: 'unauthenticated',
    user: '',
    notice: 'Your session is no longer valid. Please sign in again.',
    noticeType: 'error',
  })
  assert.equal(getMockSession(), null)
})

test('a delayed login failure after session expiry rejects as superseded and preserves the expiry notice', async () => {
  vi.useFakeTimers()
  const session = createMockSession(USER_A, { ttlMs: 1000 })
  const restoreRequest = createDeferred()
  restoreMockSession.mockReturnValueOnce(restoreRequest.promise)

  const view = renderAuth()
  await act(async () => {
    restoreRequest.resolve(session)
    await restoreRequest.promise
  })
  assert.equal(readAuthState().status, 'authenticated')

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

  let loginError
  await act(async () => {
    pendingLogin.reject(new Error('Network request failed'))
    loginError = await captureRejection(loginPromise)
  })
  assertSuperseded(loginError)

  assert.deepEqual(readAuthState(), {
    status: 'unauthenticated',
    user: '',
    notice: 'Your session has expired. Please sign in again.',
    noticeType: 'error',
  })
  assert.equal(getMockSession(), null)
})

test('a current login rejection propagates the original error unchanged', async () => {
  const view = renderAuth()
  await waitForStatus('unauthenticated')

  const rejection = new AuthServiceError('Email or password is incorrect.', {
    code: 'invalid_credentials',
    status: 401,
  })
  loginRequest.mockRejectedValueOnce(rejection)

  let loginError
  await act(async () => {
    const loginPromise = view.auth.login({
      email: USER_A.email,
      password: 'wrong-password',
    })
    loginError = await captureRejection(loginPromise)
  })

  assert.equal(loginError, rejection)
  assert.deepEqual(readAuthState(), {
    status: 'unauthenticated',
    user: '',
    notice: '',
    noticeType: '',
  })
  assert.equal(getMockSession(), null)
})

test('LoginPage silently ignores a stale credential error after unauthorized invalidation', async () => {
  renderLoginPage()
  await waitForStatus('unauthenticated')

  const pendingLogin = createDeferred()
  loginRequest.mockReturnValueOnce(pendingLogin.promise)
  fillAndSubmitLogin({ password: 'wrong-password' })

  act(() => {
    window.dispatchEvent(new CustomEvent(API_UNAUTHORIZED_EVENT))
  })

  await act(async () => {
    pendingLogin.reject(
      new AuthServiceError('Email or password is incorrect.', {
        code: 'invalid_credentials',
        status: 401,
      }),
    )
    await pendingLogin.promise.catch(() => {})
  })

  await waitFor(() => {
    assert.ok(screen.getByRole('button', { name: 'Sign in' }))
  })

  assert.equal(
    screen.getByRole('alert').textContent,
    'Your session is no longer valid. Please sign in again.',
  )
  assert.equal(screen.queryByText('Email or password is incorrect.'), null)
  assert.equal(screen.queryByText('Workspace destination'), null)
})

test('LoginPage silently ignores a stale network error after unauthorized invalidation', async () => {
  renderLoginPage()
  await waitForStatus('unauthenticated')

  const pendingLogin = createDeferred()
  loginRequest.mockReturnValueOnce(pendingLogin.promise)
  fillAndSubmitLogin()

  act(() => {
    window.dispatchEvent(new CustomEvent(API_UNAUTHORIZED_EVENT))
  })

  await act(async () => {
    pendingLogin.reject(new Error('Network request failed'))
    await pendingLogin.promise.catch(() => {})
  })

  await waitFor(() => {
    assert.ok(screen.getByRole('button', { name: 'Sign in' }))
  })

  assert.equal(
    screen.getByRole('alert').textContent,
    'Your session is no longer valid. Please sign in again.',
  )
  assert.equal(screen.queryByText('Unable to sign in. Please try again.'), null)
  assert.equal(screen.queryByText('Workspace destination'), null)
})

test('LoginPage displays a current credential failure', async () => {
  renderLoginPage()
  await waitForStatus('unauthenticated')

  loginRequest.mockRejectedValueOnce(
    new AuthServiceError('Email or password is incorrect.', {
      code: 'invalid_credentials',
      status: 401,
    }),
  )
  fillAndSubmitLogin({ password: 'wrong-password' })

  await waitFor(() => {
    assert.equal(
      screen.getByRole('alert').textContent,
      'Email or password is incorrect.',
    )
  })
  assert.ok(screen.getByRole('button', { name: 'Sign in' }))
  assert.equal(screen.queryByText('Workspace destination'), null)
})

test('LoginPage displays a current generic failure', async () => {
  renderLoginPage()
  await waitForStatus('unauthenticated')

  loginRequest.mockRejectedValueOnce(new Error('Network request failed'))
  fillAndSubmitLogin()

  await waitFor(() => {
    assert.equal(
      screen.getByRole('alert').textContent,
      'Unable to sign in. Please try again.',
    )
  })
  assert.ok(screen.getByRole('button', { name: 'Sign in' }))
  assert.equal(screen.queryByText('Workspace destination'), null)
})

test('an already-queued expiry callback from session A cannot invalidate session B, while B still expires at its own expiry', async () => {
  vi.useFakeTimers()
  const timers = captureExpiryTimers()
  try {
    const sessionA = createMockSession(USER_A, { ttlMs: 1000 })
    const restoreRequest = createDeferred()
    restoreMockSession.mockReturnValueOnce(restoreRequest.promise)

    const view = renderAuth()
    await act(async () => {
      restoreRequest.resolve(sessionA)
      await restoreRequest.promise
    })
    assert.equal(readAuthState().status, 'authenticated')
    assert.equal(readAuthState().user, USER_A.email)

    const timerA = timers.scheduled.find(({ delay }) => delay === 1000)
    assert.ok(timerA, 'expected session A expiry timer to be scheduled')

    loginRequest.mockReturnValueOnce(loginResult(USER_B))
    await act(async () => {
      await view.auth.login({
        email: USER_B.email,
        password: 'DemoPass123!',
      })
      timerA.callback()
    })

    assert.deepEqual(readAuthState(), {
      status: 'authenticated',
      user: USER_B.email,
      notice: '',
      noticeType: '',
    })
    assert.equal(getMockSession().user.email, USER_B.email)

    act(() => {
      vi.advanceTimersByTime(MOCK_SESSION_TTL_MS)
    })

    assert.deepEqual(readAuthState(), {
      status: 'unauthenticated',
      user: '',
      notice: 'Your session has expired. Please sign in again.',
      noticeType: 'error',
    })
    assert.equal(getMockSession(), null)
  } finally {
    timers.restore()
  }
})

test('a stale expiry callback cannot overwrite a logout notice', async () => {
  vi.useFakeTimers()
  const timers = captureExpiryTimers()
  try {
    const sessionA = createMockSession(USER_A, { ttlMs: 1000 })
    const restoreRequest = createDeferred()
    restoreMockSession.mockReturnValueOnce(restoreRequest.promise)

    const view = renderAuth()
    await act(async () => {
      restoreRequest.resolve(sessionA)
      await restoreRequest.promise
    })
    const timerA = timers.scheduled.find(({ delay }) => delay === 1000)
    assert.ok(timerA, 'expected session A expiry timer to be scheduled')

    act(() => {
      view.auth.logout()
      timerA.callback()
    })

    assert.deepEqual(readAuthState(), {
      status: 'unauthenticated',
      user: '',
      notice: 'You have been signed out.',
      noticeType: 'info',
    })
    assert.equal(getMockSession(), null)
  } finally {
    timers.restore()
  }
})

test('a stale expiry callback cannot overwrite an unauthorized notice', async () => {
  vi.useFakeTimers()
  const timers = captureExpiryTimers()
  try {
    const sessionA = createMockSession(USER_A, { ttlMs: 1000 })
    const restoreRequest = createDeferred()
    restoreMockSession.mockReturnValueOnce(restoreRequest.promise)

    renderAuth()
    await act(async () => {
      restoreRequest.resolve(sessionA)
      await restoreRequest.promise
    })
    const timerA = timers.scheduled.find(({ delay }) => delay === 1000)
    assert.ok(timerA, 'expected session A expiry timer to be scheduled')

    act(() => {
      window.dispatchEvent(new CustomEvent(API_UNAUTHORIZED_EVENT))
      timerA.callback()
    })

    assert.deepEqual(readAuthState(), {
      status: 'unauthenticated',
      user: '',
      notice: 'Your session is no longer valid. Please sign in again.',
      noticeType: 'error',
    })
    assert.equal(getMockSession(), null)
  } finally {
    timers.restore()
  }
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
