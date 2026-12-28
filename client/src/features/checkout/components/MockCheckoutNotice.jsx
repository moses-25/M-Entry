import { Alert } from '../../../components/index.js'

export function MockCheckoutNotice() {
  return (
    <Alert
      role="note"
      variant="info"
      title="Mock checkout and payment state is active"
      className="mb-6"
    >
      <p className="mt-1">
        Ticket availability, orders, and payment attempts stay in memory only
        and clear on reload. Payment status is never inferred from browser
        actions; real payment confirmation must come from the backend provider
        callback.
      </p>
    </Alert>
  )
}
