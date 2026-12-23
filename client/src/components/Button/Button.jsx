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
 * a <Link> styled with button classes instead of nesting Button in Link.
 */

const variantClasses = {
  primary: [
    'bg-(--color-brand-lime) text-(--color-text-inverse)',
    'font-semibold',
    'border border-transparent',
    'hover:bg-(--color-lime-hover)',
    'active:bg-(--color-lime-active)',
    'disabled:bg-(--color-border-subtle) disabled:text-(--color-text-muted)',
  ].join(' '),

  secondary: [
    'bg-transparent text-(--color-text-primary)',
    'font-medium',
    'border border-(--color-brand-cobalt)',
    'hover:bg-(--color-surface-raised) hover:border-(--color-cobalt-hover)',
    'active:bg-(--color-surface-card)',
    'disabled:border-(--color-border-subtle) disabled:text-(--color-text-muted)',
  ].join(' '),

  ghost: [
    'bg-transparent text-(--color-text-primary)',
    'font-medium',
    'border border-transparent',
    'hover:bg-(--color-surface-raised)',
    'active:bg-(--color-surface-card)',
    'disabled:text-(--color-text-muted)',
  ].join(' '),

  danger: [
    // bg: #B91C1C — white text contrast 6.47:1 ✓
    'bg-(--color-danger-surface) text-white',
    'font-semibold',
    'border border-transparent',
    // hover: #991B1B — white contrast 8.31:1 ✓
    'hover:bg-(--color-danger-hover)',
    // active: #7F1D1D — white contrast 10.02:1 ✓
    'active:bg-(--color-danger-active)',
    'disabled:bg-(--color-border-subtle) disabled:text-(--color-text-muted)',
  ].join(' '),
}

const sizeClasses = {
  sm: 'h-8 px-3 text-sm rounded-(--radius-md)',
  md: 'h-10 px-4 text-base rounded-(--radius-md)',
  lg: 'h-12 px-6 text-lg rounded-(--radius-lg)',
}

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
      className={[
        'inline-flex items-center justify-center gap-2',
        'transition-colors duration-(--duration-fast)',
        'cursor-pointer disabled:cursor-not-allowed',
        'select-none',
        variantClasses[variant] ?? variantClasses.primary,
        sizeClasses[size] ?? sizeClasses.md,
        className,
      ]
        .filter(Boolean)
        .join(' ')}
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
