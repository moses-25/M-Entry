export function MockCheckInNotice() {
  return (
    <div
      role="note"
      className="mb-6 rounded-(--radius-md) border border-(--color-brand-cobalt) bg-(--color-cobalt-badge-bg) px-4 py-3 text-sm text-(--color-cobalt-badge-text)"
    >
      <p className="font-semibold">Mock check-in data is active</p>
      <p className="mt-1">
        Usher assignments, scan results, and ticket state are in-memory demo
        data and clear on reload. Offline scanning is not enabled. Backend
        assignment and scan endpoints remain required before production use.
      </p>
    </div>
  )
}
