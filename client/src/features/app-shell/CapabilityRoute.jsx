import { Navigate } from 'react-router'
import { Spinner } from '../../components/index.js'
import { useWorkspace } from './useWorkspace.js'
import {
  WORKSPACE_KINDS,
  hasWorkspaceCapability,
} from './workspaceContext.js'

export function CapabilityRoute({ capability, children }) {
  const { workspace } = useWorkspace()

  if (workspace?.kind === WORKSPACE_KINDS.LOADING) {
    return (
      <div
        role="status"
        className="mx-auto flex max-w-6xl items-center gap-3 text-(--color-text-muted)"
      >
        <Spinner label="Loading workspace access" />
        <p>Loading workspace access…</p>
      </div>
    )
  }

  if (!hasWorkspaceCapability(workspace, capability)) {
    return <Navigate to="/app" replace />
  }

  return children
}
