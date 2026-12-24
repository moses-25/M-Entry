import { useCallback, useEffect, useMemo, useState } from 'react'
import { API_UNAUTHORIZED_EVENT } from '../../api/index.js'
import {
  AuthServiceError,
  login as loginRequest,
  register as registerRequest,
} from './mockAuth.js'
import {
  clearMockSession,
  createMockSession,
  restoreMockSession,
} from './mockSession.js'
import { AUTH_STATUS, AuthContext } from './authContext.js'

const INITIAL_STATE = {
  status: AUTH_STATUS.INITIALIZING,
  user: null,
  expiresAt: null,
}

export function AuthProvider({ children }) {
  const [authState, setAuthState] = useState(INITIAL_STATE)
  const [sessionNotice, setSessionNotice] = useState(null)

  const expireSession = useCallback((message) => {
    clearMockSession()
    setAuthState({
      status: AUTH_STATUS.UNAUTHENTICATED,
      user: null,
      expiresAt: null,
    })
    setSessionNotice({ type: 'error', message })
  }, [])

  useEffect(() => {
    let active = true

    async function restore() {
      try {
        const session = await restoreMockSession()
        if (!active) {
          return
        }
        if (session) {
          setAuthState({
            status: AUTH_STATUS.AUTHENTICATED,
            user: session.user,
            expiresAt: session.expiresAt,
          })
        } else {
          setAuthState({
            status: AUTH_STATUS.UNAUTHENTICATED,
            user: null,
            expiresAt: null,
          })
        }
      } catch (error) {
        if (!active) {
          return
        }
        setAuthState({
          status: AUTH_STATUS.UNAUTHENTICATED,
          user: null,
          expiresAt: null,
        })
        setSessionNotice({
          type: 'error',
          message:
            error instanceof AuthServiceError &&
            error.code === 'session_expired'
              ? error.message
              : 'Your session could not be restored. Please sign in again.',
        })
      }
    }

    restore()
    return () => {
      active = false
    }
  }, [])

  useEffect(() => {
    if (
      authState.status !== AUTH_STATUS.AUTHENTICATED ||
      !authState.expiresAt
    ) {
      return undefined
    }

    const remainingMs = authState.expiresAt - Date.now()
    const timeoutId = setTimeout(
      () => {
        expireSession('Your session has expired. Please sign in again.')
      },
      Math.max(0, remainingMs),
    )

    return () => clearTimeout(timeoutId)
  }, [authState.status, authState.expiresAt, expireSession])

  useEffect(() => {
    if (
      authState.status !== AUTH_STATUS.AUTHENTICATED ||
      typeof window === 'undefined'
    ) {
      return undefined
    }

    const handleUnauthorized = () => {
      expireSession('Your session is no longer valid. Please sign in again.')
    }

    window.addEventListener(API_UNAUTHORIZED_EVENT, handleUnauthorized)
    return () =>
      window.removeEventListener(API_UNAUTHORIZED_EVENT, handleUnauthorized)
  }, [authState.status, expireSession])

  const login = useCallback(async (credentials) => {
    const result = await loginRequest(credentials)
    const session = createMockSession(result.user)
    setAuthState({
      status: AUTH_STATUS.AUTHENTICATED,
      user: session.user,
      expiresAt: session.expiresAt,
    })
    setSessionNotice(null)
    return result
  }, [])

  const register = useCallback((values) => registerRequest(values), [])

  const logout = useCallback(() => {
    clearMockSession()
    setAuthState({
      status: AUTH_STATUS.UNAUTHENTICATED,
      user: null,
      expiresAt: null,
    })
    setSessionNotice({
      type: 'info',
      message: 'You have been signed out.',
    })
  }, [])

  const clearSessionNotice = useCallback(() => setSessionNotice(null), [])

  const value = useMemo(
    () => ({
      status: authState.status,
      user: authState.user,
      expiresAt: authState.expiresAt,
      sessionNotice,
      login,
      register,
      logout,
      clearSessionNotice,
    }),
    [
      authState,
      sessionNotice,
      login,
      register,
      logout,
      clearSessionNotice,
    ],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
