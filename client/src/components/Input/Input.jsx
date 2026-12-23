/**
 * Input — styled text input field.
 *
 * Always use inside a FormField to get a label and helper/error text.
 * This component handles only the visual input element itself.
 *
 * Focus behaviour
 *   The global :focus-visible rule applies a 2px Acid Lime outline.
 *   This component intentionally leaves that outline active so keyboard
 *   focus remains visible. The border also transitions to Cobalt Blue on
 *   focus to provide a complementary in-field indicator alongside it.
 *
 * Props
 *   id              — optional; connects the label in FormField (the field
 *                     supplies or generates an id automatically)
 *   type            — standard HTML input types (default: "text")
 *   placeholder     — supplementary example text, never a label replacement
 *   error           — boolean; applies error styling and aria-invalid
 *   disabled        — disables the control
 *   aria-describedby — injected automatically by FormField; pass manually
 *                      only when used outside FormField
 *   className       — additional CSS classes
 *
 * States handled
 *   default · hover · focus-visible · error · disabled
 */
export function Input({
  id,
  type = 'text',
  placeholder,
  error = false,
  disabled = false,
  className = '',
  ...props
}) {
  return (
    <input
      id={id}
      type={type}
      placeholder={placeholder}
      disabled={disabled}
      aria-invalid={error || undefined}
      className={[
        'w-full',
        'h-10 px-3',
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
        // The global :focus-visible rule supplies the accessible Acid Lime
        // outline for keyboard navigation.
        'disabled:opacity-50 disabled:cursor-not-allowed',
        className,
      ]
        .filter(Boolean)
        .join(' ')}
      {...props}
    />
  )
}
