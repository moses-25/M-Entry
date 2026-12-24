export function MockCheckoutNotice() {
  return (
    <div
      role="note"
      className="mb-6 rounded-(--radius-md) border border-(--color-brand-cobalt) bg-(--color-cobalt-badge-bg) px-4 py-3 text-sm text-(--color-cobalt-badge-text)"
    >
      <p className="font-semibold">Mock checkout and payment state is active</p>
      <p className="mt-1">
        Ticket availability, orders, and payment attempts stay in memory only
        and clear on reload. Payment status is never inferred from browser
        actions; real payment confirmation must come from the backend provider
        callback.
      </p>
    </div>
  )
}
