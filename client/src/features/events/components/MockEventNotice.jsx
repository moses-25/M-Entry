import { Alert } from '../../../components/index.js'

export function MockEventNotice() {
  return (
    <Alert
      role="note"
      variant="info"
      title="Mock event data is active"
      className="mb-6"
    >
      <p className="mt-1">
        Event records and edits stay in memory only and clear on reload.
        Backend event endpoints are still required before production use.
      </p>
    </Alert>
  )
}
