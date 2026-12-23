/**
 * Badge — compact inline status or category label.
 *
 * Uses semantic colour + text to avoid relying on colour alone to
 * communicate status (WCAG 1.4.1).
 *
 * Variants
 *   default     — Subtle Border surface, Muted Text
 *   lime        — Acid Lime; use for active, confirmed, highlighted states
 *   cobalt      — Electric Cobalt Blue; use for informational / accent states
 *   success     — semantic green
 *   warning     — semantic amber
 *   danger      — semantic red
 *
 * Contrast (WCAG AA normal text, 4.5:1 minimum)
 *   danger text #FCA5A5 on bg #3B0A0A → 8.97:1 ✓
 *   success #22C55E on blended bg     → 5.88:1 ✓
 *   warning #F59E0B on blended bg     → 6.18:1 ✓
 *
 * Usage
 *   <Badge>Draft</Badge>
 *   <Badge variant="lime">Published</Badge>
 *   <Badge variant="danger">Cancelled</Badge>
 */

const variantClasses = {
  default: [
    'bg-(--color-surface-raised)',
    'text-(--color-text-muted)',
    'border border-(--color-border-subtle)',
  ].join(' '),

  lime: [
    'bg-(--color-lime-badge-bg)',
    'text-(--color-brand-lime)',
    'border border-(--color-lime-badge-border)',
  ].join(' '),

  cobalt: [
    'bg-(--color-cobalt-badge-bg)',
    'text-(--color-cobalt-badge-text)',
    'border border-(--color-brand-cobalt)',
  ].join(' '),

  success: [
    'bg-(--color-success)/15',
    'text-(--color-success)',
    'border border-(--color-success)/30',
  ].join(' '),

  warning: [
    'bg-(--color-warning)/15',
    'text-(--color-warning)',
    'border border-(--color-warning)/30',
  ].join(' '),

  danger: [
    // bg: #3B0A0A, text: #FCA5A5 → 8.97:1 ✓
    // border: #EF4444 on #3B0A0A → 4.52:1 ✓ (non-text 3:1 req)
    'bg-(--color-danger-badge-bg)',
    'text-(--color-danger-badge-text)',
    'border border-(--color-danger)',
  ].join(' '),
}

export function Badge({
  children,
  variant = 'default',
  className = '',
  ...props
}) {
  return (
    <span
      className={[
        'inline-flex items-center',
        'px-2 py-0.5',
        'text-xs font-medium',
        'rounded-(--radius-full)',
        'whitespace-nowrap',
        variantClasses[variant] ?? variantClasses.default,
        className,
      ]
        .filter(Boolean)
        .join(' ')}
      {...props}
    >
      {children}
    </span>
  )
}
