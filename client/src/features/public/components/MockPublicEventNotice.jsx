import { Alert } from '../../../components/index.js'

export function MockPublicEventNotice() {
  return (
    <Alert
      role="note"
      variant="info"
      title="Mock public event data is active"
      className="mb-6"
    >
      <p className="mt-1">
        Published events come from the shared in-memory demo store and clear on
        reload. Backend public discovery endpoints are still required before
        production use.
      </p>
    </Alert>
  )
}
