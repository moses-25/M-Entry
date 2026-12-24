export function MockPublicEventNotice() {
  return (
    <div
      role="note"
      className="mb-6 rounded-(--radius-md) border border-(--color-brand-cobalt) bg-(--color-cobalt-badge-bg) px-4 py-3 text-sm text-(--color-cobalt-badge-text)"
    >
      <p className="font-semibold">Mock public event data is active</p>
      <p className="mt-1">
        Published events come from the shared in-memory demo store and clear on
        reload. Backend public discovery endpoints are still required before
        production use.
      </p>
    </div>
  )
}
