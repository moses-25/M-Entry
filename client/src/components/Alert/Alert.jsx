/**
 * Alert — shared inline status, notice, and feedback surface.
 *
 * Variants use semantic tokens only and pair colour with an explicit
 * role/text message so meaning is never conveyed by colour alone.
 *
 * Variants
 *   info    — Cobalt informational surface (mock notices, neutral feedback)
 *   success — Semantic green confirmation feedback
 *   warning — Semantic amber caution feedback
 *   danger  — Semantic red error blocking feedback
 *
 * Contrast (WCAG 2.2 AA)
 *   info    #6B9EFF on #061238 → 6.91:1; border #1E6FE8 → 3.90:1 ✓
 *   danger  #FCA5A5 on #3B0A0A → 8.97:1; border #EF4444 → 4.52:1 ✓
 *   success #22C55E on dark/15 tint → >4.5:1; border meets 3:1 ✓
 *   warning #F59E0B on dark/10 tint → >4.5:1; border meets 3:1 ✓
 *
 * Props
 *   variant   — "info" (default) | "success" | "warning" | "danger"
 *   title     — optional bold heading rendered above the body
 *   role      — ARIA role ("status" default; use "alert" for errors and
 *               "note" for static notices)
 *   className — additional CSS classes
 *   children  — alert body content
 */
const variantClasses = {
  info: [
    'border-(--color-cobalt-border)',
    'bg-(--color-cobalt-badge-bg)',
    'text-(--color-cobalt-badge-text)',
  ].join(' '),

  success: [
    'border-(--color-success)',
    'bg-(--color-success)/15',
    'text-(--color-success)',
  ].join(' '),

  warning: [
    'border-(--color-warning)',
    'bg-(--color-warning)/10',
    'text-(--color-warning)',
  ].join(' '),

  danger: [
    'border-(--color-danger)',
    'bg-(--color-danger-badge-bg)',
    'text-(--color-danger-badge-text)',
  ].join(' '),
}

export function Alert({
  variant = 'info',
  title,
  role = 'status',
  className = '',
  children,
  ...props
}) {
  return (
    <div
      role={role}
      className={[
        'rounded-(--radius-md) border px-4 py-3 text-sm',
        variantClasses[variant] ?? variantClasses.info,
        className,
      ]
        .filter(Boolean)
        .join(' ')}
      {...props}
    >
      {title && <p className="font-semibold">{title}</p>}
      {children}
    </div>
  )
}
