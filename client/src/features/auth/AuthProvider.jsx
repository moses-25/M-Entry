import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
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
import {
  AUTH_STATUS,
  AuthContext,
  AuthRequestSupersededError,
} from './authContext.js'

const INITIAL_STATE = {
  status: AUTH_STATUS.INITIALIZING,
  user: null,
  expiresAt: null,
  sessionVersion: 0,
}

export function AuthProvider({ children }) {
  const [authState, setAuthState] = useState(INITIAL_STATE)
  const [sessionNotice, setSessionNotice] = useState(null)
  const authRequestIdRef = useRef(0)
  const sessionVersionRef = useRef(0)

  const bumpSessionVersion = useCallback(() => {
    sessionVersionRef.current += 1
    return sessionVersionRef.current
  }, [])

  const expireSession = useCallback(
    (message) => {
      authRequestIdRef.current += 1
      const sessionVersion = bumpSessionVersion()
      clearMockSession()
      setAuthState({
        status: AUTH_STATUS.UNAUTHENTICATED,
        user: null,
        expiresAt: null,
        sessionVersion,
      })
      setSessionNotice({ type: 'error', message })
    },
    [bumpSessionVersion],
  )

  useEffect(() => {
    let active = true
    const requestId = authRequestIdRef.current + 1
    authRequestIdRef.current = requestId

    async function restore() {
      try {
        const session = await restoreMockSession()
        if (!active || requestId !== authRequestIdRef.current) {
          return
        }
        if (session) {
          const sessionVersion = bumpSessionVersion()
          setAuthState({
            status: AUTH_STATUS.AUTHENTICATED,
            user: session.user,
            expiresAt: session.expiresAt,
            sessionVersion,
          })
        } else {
          const sessionVersion = bumpSessionVersion()
          setAuthState({
            status: AUTH_STATUS.UNAUTHENTICATED,
            user: null,
            expiresAt: null,
            sessionVersion,
          })
        }
      } catch (error) {
        if (!active || requestId !== authRequestIdRef.current) {
          return
        }
        const sessionVersion = bumpSessionVersion()
        setAuthState({
          status: AUTH_STATUS.UNAUTHENTICATED,
          user: null,
          expiresAt: null,
          sessionVersion,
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
  }, [bumpSessionVersion])

  useEffect(() => {
    if (
      authState.status !== AUTH_STATUS.AUTHENTICATED ||
      !authState.expiresAt
    ) {
      return undefined
    }

    const sessionVersion = authState.sessionVersion
    const remainingMs = authState.expiresAt - Date.now()
    const timeoutId = setTimeout(
      () => {
        if (sessionVersion !== sessionVersionRef.current) {
          return
        }
        expireSession('Your session has expired. Please sign in again.')
      },
      Math.max(0, remainingMs),
    )

    return () => clearTimeout(timeoutId)
  }, [
    authState.status,
    authState.expiresAt,
    authState.sessionVersion,
    expireSession,
  ])

  useEffect(() => {
    if (typeof window === 'undefined') {
      return undefined
    }

    const handleUnauthorized = () => {
      expireSession('Your session is no longer valid. Please sign in again.')
    }

    window.addEventListener(API_UNAUTHORIZED_EVENT, handleUnauthorized)
    return () =>
      window.removeEventListener(API_UNAUTHORIZED_EVENT, handleUnauthorized)
  }, [expireSession])

  const login = useCallback(
    async (credentials) => {
      const requestId = authRequestIdRef.current + 1
      authRequestIdRef.current = requestId
      let result
      try {
        result = await loginRequest(credentials)
      } catch (error) {
        if (requestId !== authRequestIdRef.current) {
          throw new AuthRequestSupersededError()
        }
        throw error
      }
      if (requestId !== authRequestIdRef.current) {
        throw new AuthRequestSupersededError()
      }
      const session = createMockSession(result.user)
      const sessionVersion = bumpSessionVersion()
      setAuthState({
        status: AUTH_STATUS.AUTHENTICATED,
        user: session.user,
        expiresAt: session.expiresAt,
        sessionVersion,
      })
      setSessionNotice(null)
      return result
    },
    [bumpSessionVersion],
  )

  const register = useCallback((values) => registerRequest(values), [])

  const logout = useCallback(() => {
    authRequestIdRef.current += 1
    const sessionVersion = bumpSessionVersion()
    clearMockSession()
    setAuthState({
      status: AUTH_STATUS.UNAUTHENTICATED,
      user: null,
      expiresAt: null,
      sessionVersion,
    })
    setSessionNotice({
      type: 'info',
      message: 'You have been signed out.',
    })
  }, [bumpSessionVersion])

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
