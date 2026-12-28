import { Alert } from '../../../components/index.js'

export function MockTicketTierNotice() {
  return (
    <Alert
      role="note"
      variant="info"
      title="Mock ticket category data is active"
      className="mb-6"
    >
      <p className="mt-1">
        Categories, prices, quantities, and sale windows stay in memory only
        and clear on reload. Backend ticket-tier endpoints and currency handling
        are still required before production use.
      </p>
    </Alert>
  )
}
