import { Alert } from '../../../components/index.js'

export function MockTicketNotice() {
  return (
    <Alert
      role="note"
      variant="info"
      title="Mock ticket wallet data is active"
      className="mb-6"
    >
      <p className="mt-1">
        Tickets and demo QR credentials are in-memory stand-ins and clear on
        reload. They are not valid for entry. Backend ticket issuance and
        retrieval endpoints are still required before production use.
      </p>
    </Alert>
  )
}
