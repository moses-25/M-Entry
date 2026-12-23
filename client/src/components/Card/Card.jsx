/**
 * Card — dark surface container for grouping related content.
 *
 * Renders a Charcoal Surface panel with a subtle border and consistent
 * padding. Use when grouping or separating content genuinely improves
 * comprehension. Do not nest Cards inside Cards without a clear reason.
 *
 * Props
 *   as        — rendered HTML element (default: "div")
 *   raised    — boolean; uses Secondary Surface instead of Charcoal Surface
 *   padding   — "none" | "sm" | "md" (default) | "lg"
 *   className — additional CSS classes
 *   children  — card body content
 */
const paddingClasses = {
  none: 'p-0',
  sm:   'p-4',
  md:   'p-6',
  lg:   'p-8',
}

export function Card({
  as: Tag = 'div',
  raised = false,
  padding = 'md',
  className = '',
  children,
  ...props
}) {
  return (
    <Tag
      className={[
        raised
          ? 'bg-(--color-surface-raised)'
          : 'bg-(--color-surface-card)',
        'border border-(--color-border-subtle)',
        'rounded-(--radius-lg)',
        paddingClasses[padding] ?? paddingClasses.md,
        className,
      ]
        .filter(Boolean)
        .join(' ')}
      {...props}
    >
      {children}
    </Tag>
  )
}
