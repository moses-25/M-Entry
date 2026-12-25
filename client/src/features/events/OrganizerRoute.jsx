import { CapabilityRoute } from '../app-shell/CapabilityRoute.jsx'

export function OrganizerRoute({ children }) {
  return (
    <CapabilityRoute capability="eventOperations">{children}</CapabilityRoute>
  )
}
