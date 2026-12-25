import { createContext } from 'react'

export const ORGANIZATION_STATUS = Object.freeze({
  IDLE: 'idle',
  LOADING: 'loading',
  READY: 'ready',
  ERROR: 'error',
})

export const OrganizationContext = createContext(null)
