/**
 * Select — styled native select field.
 *
 * Wraps the shared fieldStyles.getSelectClassName() grammar and renders the
 * consistent chevron overlay so consumers do not duplicate wrapper markup.
 * Native keyboard behaviour (arrow keys, type-ahead, Tab) and the global
 * :focus-visible Acid Lime outline are preserved.
 *
 * Use inside a FormField, or pair it with a visible <label htmlFor={id}>
 * when the layout requires custom control placement.
 *
 * Props
 *   id              — optional; connects the label in FormField
 *   error           — boolean; applies error styling and aria-invalid
 *   disabled        — disables the control
 *   wrapperClassName — additional classes for the relative wrapper
 *   className       — additional classes for the <select>
 *   children        — <option> / <optgroup> elements
 */
import { getSelectClassName } from '../Input/fieldStyles.js'

export function Select({
  id,
  error = false,
  disabled = false,
  wrapperClassName = '',
  className = '',
  children,
  ...props
}) {
  return (
    <div className={['relative', wrapperClassName].filter(Boolean).join(' ')}>
      <select
        id={id}
        disabled={disabled}
        aria-invalid={error || undefined}
        className={getSelectClassName({
          error,
          className: ['pr-9', className].filter(Boolean).join(' '),
        })}
        {...props}
      >
        {children}
      </select>
      <span
        aria-hidden="true"
        className={[
          'pointer-events-none absolute right-3 top-1/2 -translate-y-1/2',
          error
            ? 'text-(--color-danger)'
            : 'text-(--color-text-muted)',
          disabled ? 'opacity-50' : '',
        ]
          .filter(Boolean)
          .join(' ')}
      >
        <svg
          className="h-4 w-4"
          viewBox="0 0 20 20"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M5 7.5 10 12.5 15 7.5" />
        </svg>
      </span>
    </div>
  )
}
