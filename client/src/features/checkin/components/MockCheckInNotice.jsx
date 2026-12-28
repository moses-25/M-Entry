import { Alert } from '../../../components/index.js'

export function MockCheckInNotice() {
  return (
    <Alert
      role="note"
      variant="info"
      title="Mock check-in data is active"
      className="mb-6"
    >
      <p className="mt-1">
        Usher assignments, scan results, and ticket state are in-memory demo
        data and clear on reload. Offline scanning is not enabled. Backend
        assignment and scan endpoints remain required before production use.
      </p>
    </Alert>
  )
}
