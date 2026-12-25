export function MockOrderNotice() {
  return (
    <div
      role="note"
      className="mb-6 rounded-(--radius-md) border border-(--color-brand-cobalt) bg-(--color-cobalt-badge-bg) px-4 py-3 text-sm text-(--color-cobalt-badge-text)"
    >
      <p className="font-semibold">Mock order data is active</p>
      <p className="mt-1">
        Order and attendee records stay in memory only and clear on reload.
        Backend order overview endpoints are still required before production
        use.
      </p>
    </div>
  )
}
