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
    'border border-(--color-cobalt-border)',
    'hover:bg-(--color-surface-raised) hover:border-(--color-cobalt-border-hover)',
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
    'bg-(--color-danger-surface) text-(--color-white)',
    'font-semibold',
    'border border-transparent',
    'hover:bg-(--color-danger-hover)',
    'active:bg-(--color-danger-active)',
    'disabled:bg-(--color-border-subtle) disabled:text-(--color-text-muted)',
  ].join(' '),
}

const sizeClasses = {
  sm: 'h-8 px-3 text-sm rounded-(--radius-md)',
  md: 'h-10 px-4 text-base rounded-(--radius-md)',
  lg: 'h-12 px-6 text-lg rounded-(--radius-lg)',
}

export function getButtonClassName({
  variant = 'primary',
  size = 'md',
  className = '',
} = {}) {
  return [
    'inline-flex items-center justify-center gap-2',
    'transition-colors duration-(--duration-fast)',
    'cursor-pointer disabled:cursor-not-allowed',
    'select-none no-underline hover:no-underline',
    variantClasses[variant] ?? variantClasses.primary,
    sizeClasses[size] ?? sizeClasses.md,
    className,
  ]
    .filter(Boolean)
    .join(' ')
}
