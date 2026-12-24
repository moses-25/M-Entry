import { Navigate } from 'react-router'
import { Spinner } from '../../components/index.js'
import { useWorkspace } from '../app-shell/useWorkspace.js'
import { WORKSPACE_KINDS } from '../app-shell/workspaceContext.js'

export function OrganizerRoute({ children }) {
  const { workspace } = useWorkspace()

  if (workspace.kind === WORKSPACE_KINDS.LOADING) {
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

  if (!workspace.capabilities.eventOperations) {
    return <Navigate to="/app" replace />
  }

  return children
}
