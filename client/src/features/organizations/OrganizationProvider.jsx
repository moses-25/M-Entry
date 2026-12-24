import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useAuth } from '../auth/useAuth.js'
import { AUTH_STATUS } from '../auth/authContext.js'
import {
  OrganizationServiceError,
  getMyOrganization,
  listMyOrganizations,
} from './mockOrganizations.js'
import { ORGANIZATION_STATUS, OrganizationContext } from './organizationContext.js'

const EMPTY_VALUE = Object.freeze({
  status: ORGANIZATION_STATUS.IDLE,
  organizations: [],
  activeOrganization: null,
  switchingOrganizationId: null,
  error: null,
  notice: null,
  selectOrganization: async () => {},
  refreshOrganizations: async () => {},
  clearError: () => {},
})

function toNotice(removedOrganization) {
  if (!removedOrganization) {
    return null
  }
  return `Your access to ${removedOrganization.organizationName} is no longer active. Continue with the selected active organization or choose another.`
}

function OrganizationSession({ user, children }) {
  const [state, setState] = useState({
    status: ORGANIZATION_STATUS.LOADING,
    organizations: [],
    activeOrganizationId: null,
    switchingOrganizationId: null,
    error: null,
    notice: null,
  })
  const requestIdRef = useRef(0)

  useEffect(() => {
    let active = true
    const requestId = requestIdRef.current + 1
    requestIdRef.current = requestId

    listMyOrganizations(user.userId)
      .then((organizations) => {
        if (!active || requestId !== requestIdRef.current) {
          return
        }
        setState({
          status: ORGANIZATION_STATUS.READY,
          organizations,
          activeOrganizationId: organizations[0]?.organizationId ?? null,
          switchingOrganizationId: null,
          error: null,
          notice: null,
        })
      })
      .catch(() => {
        if (!active || requestId !== requestIdRef.current) {
          return
        }
        setState({
          status: ORGANIZATION_STATUS.ERROR,
          organizations: [],
          activeOrganizationId: null,
          switchingOrganizationId: null,
          error:
            'Organizations could not be loaded. Check your connection and try again.',
          notice: null,
        })
      })

    return () => {
      active = false
    }
  }, [user.userId])

  const refreshOrganizations = useCallback(async () => {
    const requestId = requestIdRef.current + 1
    requestIdRef.current = requestId
    const previousActiveId = state.activeOrganizationId

    setState((current) => ({
      ...current,
      status: ORGANIZATION_STATUS.LOADING,
      switchingOrganizationId: null,
      error: null,
      notice: null,
    }))

    try {
      const organizations = await listMyOrganizations(user.userId)
      if (requestId !== requestIdRef.current) {
        return
      }

      const removedOrganization =
        previousActiveId !== null
          ? state.organizations.find(
              (organization) =>
                organization.organizationId === previousActiveId,
            )
          : null
      const activeOrganizationId = organizations.some(
        (organization) => organization.organizationId === previousActiveId,
      )
        ? previousActiveId
        : (organizations[0]?.organizationId ?? null)

      setState({
        status: ORGANIZATION_STATUS.READY,
        organizations,
        activeOrganizationId,
        switchingOrganizationId: null,
        error: null,
        notice:
          removedOrganization &&
          activeOrganizationId !== previousActiveId
            ? toNotice(removedOrganization)
            : null,
      })
    } catch {
      if (requestId !== requestIdRef.current) {
        return
      }
      setState((current) => ({
        ...current,
        status: ORGANIZATION_STATUS.ERROR,
        switchingOrganizationId: null,
        error:
          'Organizations could not be refreshed. Check your connection and try again.',
      }))
    }
  }, [state.organizations, state.activeOrganizationId, user.userId])

  const selectOrganization = useCallback(
    async (organizationId) => {
      if (!organizationId) {
        return
      }

      const requestId = requestIdRef.current + 1
      requestIdRef.current = requestId
      setState((current) => ({
        ...current,
        switchingOrganizationId: organizationId,
        error: null,
        notice: null,
      }))

      try {
        const organization = await getMyOrganization(user.userId, organizationId)
        if (requestId !== requestIdRef.current) {
          return
        }
        setState((current) => {
          const existing = current.organizations.some(
            (candidate) => candidate.organizationId === organizationId,
          )
          return {
            ...current,
            organizations: existing
              ? current.organizations.map((candidate) =>
                  candidate.organizationId === organizationId
                    ? organization
                    : candidate,
                )
              : [...current.organizations, organization],
            activeOrganizationId: organizationId,
            switchingOrganizationId: null,
            error: null,
          }
        })
      } catch (error) {
        if (requestId !== requestIdRef.current) {
          return
        }
        const accessRemoved =
          error instanceof OrganizationServiceError &&
          error.code === 'organization_access_revoked'
        setState((current) => {
          const organizations = accessRemoved
            ? current.organizations.filter(
                (organization) => organization.organizationId !== organizationId,
              )
            : current.organizations
          const removedOrganization = current.organizations.find(
            (organization) => organization.organizationId === organizationId,
          )
          const activeOrganizationId = accessRemoved
            ? current.activeOrganizationId === organizationId
              ? (organizations[0]?.organizationId ?? null)
              : current.activeOrganizationId
            : current.activeOrganizationId

          return {
            ...current,
            organizations,
            activeOrganizationId,
            switchingOrganizationId: null,
            error:
              error instanceof OrganizationServiceError
                ? error.message
                : 'The organization could not be changed. Please try again.',
            notice: accessRemoved ? toNotice(removedOrganization) : null,
          }
        })
      }
    },
    [user.userId],
  )

  const clearError = useCallback(() => {
    setState((current) =>
      current.error ? { ...current, error: null } : current,
    )
  }, [])

  const activeOrganization =
    state.organizations.find(
      (organization) =>
        organization.organizationId === state.activeOrganizationId,
    ) ?? null

  const value = useMemo(
    () => ({
      status: state.status,
      organizations: state.organizations,
      activeOrganization,
      switchingOrganizationId: state.switchingOrganizationId,
      error: state.error,
      notice: state.notice,
      selectOrganization,
      refreshOrganizations,
      clearError,
    }),
    [
      state,
      activeOrganization,
      selectOrganization,
      refreshOrganizations,
      clearError,
    ],
  )

  return (
    <OrganizationContext.Provider value={value}>
      {children}
    </OrganizationContext.Provider>
  )
}

export function OrganizationProvider({ children }) {
  const { status, user } = useAuth()

  if (status !== AUTH_STATUS.AUTHENTICATED || !user) {
    return (
      <OrganizationContext.Provider value={EMPTY_VALUE}>
        {children}
      </OrganizationContext.Provider>
    )
  }

  return (
    <OrganizationSession key={user.userId} user={user}>
      {children}
    </OrganizationSession>
  )
}
