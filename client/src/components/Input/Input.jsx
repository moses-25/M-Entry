/**
 * Input — styled text input field.
 *
 * Always use inside a FormField to get a label and helper/error text.
 * This component handles only the visual input element itself.
 *
 * Focus behaviour
 *   The global :focus-visible rule applies a 2px Acid Lime outline — the
 *   primary keyboard focus indicator. The border also transitions to Cobalt
 *   Blue on hover/focus (--color-cobalt-border) to provide a complementary
 *   in-field indicator. Both come from fieldStyles.getFieldClassName().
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
import { getFieldClassName } from './fieldStyles.js'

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
      className={getFieldClassName({ error, className })}
      {...props}
    />
  )
}
