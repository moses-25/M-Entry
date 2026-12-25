import { Navigate, useLocation } from 'react-router'
import { SkipLink, Spinner } from '../../components/index.js'
import { AUTH_STATUS } from './authContext.js'
import { useAuth } from './useAuth.js'

export function ProtectedRoute({ children }) {
  const { status } = useAuth()
  const location = useLocation()

  if (status === AUTH_STATUS.INITIALIZING) {
    return (
      <>
        <SkipLink />
        <main
          id="main-content"
          tabIndex={-1}
          className="flex min-h-svh flex-1 items-center justify-center py-24 focus:outline-none"
        >
          <div className="flex flex-col items-center gap-4 text-center">
            <Spinner size="lg" label="Checking your session" />
            <p className="text-sm text-(--color-text-muted)">
              Checking your session…
            </p>
          </div>
        </main>
      </>
    )
  }

  if (status !== AUTH_STATUS.AUTHENTICATED) {
    return <Navigate to="/login" replace state={{ from: location }} />
  }

  return children
}
