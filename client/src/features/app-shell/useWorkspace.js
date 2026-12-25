import { useMemo } from 'react'
import { useAuth } from '../auth/useAuth.js'
import { ORGANIZATION_STATUS } from '../organizations/organizationContext.js'
import { useOrganizations } from '../organizations/useOrganizations.js'
import {
  WORKSPACE_KINDS,
  getWorkspaceNavigation,
  resolveWorkspaceContext,
} from './workspaceContext.js'

export function useWorkspace() {
  const { user, logout } = useAuth()
  const {
    activeOrganization,
    status: organizationStatus,
    organizations,
    error: organizationError,
    refreshOrganizations,
  } = useOrganizations()
  const workspace = useMemo(() => {
    const resolved = resolveWorkspaceContext(user, activeOrganization)
    if (
      resolved.kind === WORKSPACE_KINDS.ORGANIZER_WITHOUT_ORGANIZATION &&
      organizationStatus === ORGANIZATION_STATUS.LOADING
    ) {
      return {
        ...resolved,
        kind: WORKSPACE_KINDS.LOADING,
        eyebrow: 'Organization context',
        label: 'Loading workspace',
        roleCode: 'LOADING',
        description:
          'Loading the active organization and workspace context from the API.',
        responsibilities: [],
      }
    }
    return resolved
  }, [user, activeOrganization, organizationStatus])
  const navigation = useMemo(
    () => getWorkspaceNavigation(workspace),
    [workspace],
  )

  return {
    user,
    logout,
    workspace,
    navigation,
    activeOrganization,
    organizationStatus,
    organizationError,
    organizationCount: organizations.length,
    refreshOrganizations,
  }
}
