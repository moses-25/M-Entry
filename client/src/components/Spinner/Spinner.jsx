/**
 * Spinner — accessible loading indicator.
 *
 * Renders a CSS-animated ring. The visible element is hidden from
 * assistive technology; the status role and label are announced instead.
 *
 * Props
 *   size     — "sm" | "md" (default) | "lg"
 *   label    — screen-reader announcement (default: "Loading")
 *   className — additional CSS classes
 *
 * Usage
 *   <Spinner />
 *   <Spinner size="sm" label="Fetching events" />
 */

const sizeClasses = {
  sm: 'h-4 w-4 border-2',
  md: 'h-8 w-8 border-2',
  lg: 'h-12 w-12 border-[3px]',
}

export function Spinner({ size = 'md', label = 'Loading', className = '' }) {
  return (
    <span
      role="status"
      aria-label={label}
      className={['inline-flex items-center justify-center', className]
        .filter(Boolean)
        .join(' ')}
    >
      <span
        aria-hidden="true"
        className={[
          'animate-spin rounded-full',
          'border-current border-t-transparent',
          'opacity-80',
          sizeClasses[size] ?? sizeClasses.md,
        ].join(' ')}
      />
    </span>
  )
}
