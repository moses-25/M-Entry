export function Textarea({
  id,
  rows = 4,
  placeholder,
  error = false,
  disabled = false,
  className = '',
  ...props
}) {
  return (
    <textarea
      id={id}
      rows={rows}
      placeholder={placeholder}
      disabled={disabled}
      aria-invalid={error || undefined}
      className={[
        'w-full px-3 py-2',
        'rounded-(--radius-md)',
        'bg-(--color-surface-raised)',
        'text-(--color-text-primary)',
        'text-base font-normal',
        'placeholder:text-(--color-text-muted)',
        'border',
        error
          ? 'border-(--color-danger)'
          : 'border-(--color-border-subtle)',
        'transition-colors duration-(--duration-fast)',
        'hover:border-(--color-brand-cobalt)',
        error
          ? 'focus:border-(--color-danger)'
          : 'focus:border-(--color-brand-cobalt)',
        'disabled:opacity-50 disabled:cursor-not-allowed',
        className,
      ]
        .filter(Boolean)
        .join(' ')}
      {...props}
    />
  )
}
