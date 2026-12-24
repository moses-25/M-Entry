export function MockTicketTierNotice() {
  return (
    <div
      role="note"
      className="mb-6 rounded-(--radius-md) border border-(--color-brand-cobalt) bg-(--color-cobalt-badge-bg) px-4 py-3 text-sm text-(--color-cobalt-badge-text)"
    >
      <p className="font-semibold">Mock ticket category data is active</p>
      <p className="mt-1">
        Categories, prices, quantities, and sale windows stay in memory only
        and clear on reload. Backend ticket-tier endpoints and currency handling
        are still required before production use.
      </p>
    </div>
  )
}
