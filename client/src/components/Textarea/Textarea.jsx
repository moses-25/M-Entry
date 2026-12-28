/**
 * Textarea — styled multi-line text input field.
 *
 * Always use inside a FormField to get a label and helper/error text.
 * This component handles only the visual textarea element itself.
 *
 * Focus behaviour
 *   The global :focus-visible rule applies a 2px Acid Lime outline — the
 *   primary keyboard focus indicator. The border transitions to Cobalt Blue
 *   on hover/focus via fieldStyles.getTextareaClassName().
 *
 * Props
 *   id              — optional; connects the label in FormField
 *   rows            — visible row height (default: 4)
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
import { getTextareaClassName } from '../Input/fieldStyles.js'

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
      className={getTextareaClassName({ error, className })}
      {...props}
    />
  )
}
