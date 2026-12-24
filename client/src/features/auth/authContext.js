import { createContext } from 'react'

export const AUTH_STATUS = Object.freeze({
  INITIALIZING: 'initializing',
  AUTHENTICATED: 'authenticated',
  UNAUTHENTICATED: 'unauthenticated',
})

export const AuthContext = createContext(null)
