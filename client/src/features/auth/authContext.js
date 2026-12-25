import { createContext } from 'react'

export const AUTH_STATUS = Object.freeze({
  INITIALIZING: 'initializing',
  AUTHENTICATED: 'authenticated',
  UNAUTHENTICATED: 'unauthenticated',
})

export const AUTH_REQUEST_SUPERSEDED_CODE = 'auth_request_superseded'

export class AuthRequestSupersededError extends Error {
  constructor(
    message = 'The authentication request was superseded by a newer authentication action.',
  ) {
    super(message)
    this.name = 'AuthRequestSupersededError'
    this.code = AUTH_REQUEST_SUPERSEDED_CODE
  }
}

export const AuthContext = createContext(null)
