export function MockEventNotice() {
  return (
    <div
      role="note"
      className="mb-6 rounded-(--radius-md) border border-(--color-brand-cobalt) bg-(--color-cobalt-badge-bg) px-4 py-3 text-sm text-(--color-cobalt-badge-text)"
    >
      <p className="font-semibold">Mock event data is active</p>
      <p className="mt-1">
        Event records and edits stay in memory only and clear on reload.
        Backend event endpoints are still required before production use.
      </p>
    </div>
  )
}
