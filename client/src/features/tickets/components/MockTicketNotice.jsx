export function MockTicketNotice() {
  return (
    <div
      role="note"
      className="mb-6 rounded-(--radius-md) border border-(--color-brand-cobalt) bg-(--color-cobalt-badge-bg) px-4 py-3 text-sm text-(--color-cobalt-badge-text)"
    >
      <p className="font-semibold">Mock ticket wallet data is active</p>
      <p className="mt-1">
        Tickets and demo QR credentials are in-memory stand-ins and clear on
        reload. They are not valid for entry. Backend ticket issuance and
        retrieval endpoints are still required before production use.
      </p>
    </div>
  )
}
