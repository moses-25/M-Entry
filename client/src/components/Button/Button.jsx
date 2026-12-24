/**
 * Button — shared interactive control.
 *
 * Variants
 *   primary    — Acid Lime surface, Midnight Black text. Use for the single
 *                most important action on a view.
 *   secondary  — Transparent surface with Cobalt Blue border. Use for
 *                supporting actions.
 *   ghost      — No surface or border. Use for low-priority or inline actions.
 *   danger     — Semantic danger treatment. Use for destructive actions.
 *
 * Sizes
 *   sm | md (default) | lg
 *
 * States handled
 *   default · hover · focus-visible · active · disabled · loading
 *
 * Contrast (WCAG AA normal text, 4.5:1 minimum)
 *   primary  — #030407 on #D4FF24 → 17.70:1 ✓
 *   danger   — white on #B91C1C  →  6.47:1 ✓
 *              white on #991B1B  →  8.31:1 ✓ (hover)
 *              white on #7F1D1D  → 10.02:1 ✓ (active)
 *
 * Usage
 *   <Button>Save</Button>
 *   <Button variant="secondary" size="sm">Cancel</Button>
 *   <Button variant="danger" loading>Deleting…</Button>
 *   <Button disabled>Unavailable</Button>
 *
 * The component renders a native <button> element. For navigation, use
 * ButtonLink or a <Link> styled with getButtonClassName.
 */
import { getButtonClassName } from './buttonStyles.js'

export function Button({
  children,
  variant = 'primary',
  size = 'md',
  type = 'button',
  disabled = false,
  loading = false,
  className = '',
  ...props
}) {
  const isDisabled = disabled || loading

  return (
    <button
      type={type}
      disabled={isDisabled}
      aria-disabled={isDisabled}
      aria-busy={loading || undefined}
      className={getButtonClassName({ variant, size, className })}
      {...props}
    >
      {loading && (
        <span
          aria-hidden="true"
          className="inline-block h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent"
        />
      )}
      {children}
    </button>
  )
}
