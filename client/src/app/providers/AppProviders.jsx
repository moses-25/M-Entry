import { AuthProvider } from '../../features/auth/AuthProvider.jsx'
import { OrganizationProvider } from '../../features/organizations/OrganizationProvider.jsx'

export function AppProviders({ children }) {
  return (
    <AuthProvider>
      <OrganizationProvider>{children}</OrganizationProvider>
    </AuthProvider>
  )
}
