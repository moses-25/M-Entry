import { useContext } from 'react'
import { OrganizationContext } from './organizationContext.js'

export function useOrganizations() {
  const context = useContext(OrganizationContext)
  if (!context) {
    throw new Error(
      'useOrganizations must be used within an OrganizationProvider',
    )
  }
  return context
}
