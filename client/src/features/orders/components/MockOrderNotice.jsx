import { Alert } from '../../../components/index.js'

export function MockOrderNotice() {
  return (
    <Alert
      role="note"
      variant="info"
      title="Mock order data is active"
      className="mb-6"
    >
      <p className="mt-1">
        Order and attendee records stay in memory only and clear on reload.
        Backend order overview endpoints are still required before production
        use.
      </p>
    </Alert>
  )
}
