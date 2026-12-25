import { Children, Fragment, cloneElement, isValidElement, useId } from 'react'

/**
 * FormField — accessible form control wrapper.
 *
 * Renders a label, the control (passed as children), optional helper text,
 * and an error message, and wires them together programmatically:
 *
 *   label[for]          → matches the control's id
 *   control[aria-describedby] → points to the helper/error paragraph id
 *   control[aria-invalid]     → set to "true" when error is present
 *   control[required]         → forwarded to the native control when required
 *
 * These associations are injected automatically via React.cloneElement so
 * callers do not need to wire them manually. Any aria-describedby value
 * the caller already provides on the child is preserved and merged.
 *
 * An explicit FormField `id` takes precedence and is applied to both the
 * label and the control. If no wrapper id is supplied, the child's existing
 * id is preserved; otherwise a stable generated id is used.
 *
 * Usage
 *   <FormField
 *     id="email"
 *     label="Email address"
 *     helperText="We will never share your email."
 *     error="Enter a valid email address."
 *     required
 *   >
 *     <Input id="email" type="email" error={!!emailError} />
 *   </FormField>
 *
 * The child must be a single form control element and must accept standard
 * HTML input attributes (id, aria-describedby, aria-invalid, required)
 * either directly or via a ...props spread. FormField cannot verify that a
 * custom component forwards those props; unsupported wrappers or fragments
 * are reported with a development warning because their associations would
 * not be applied.
 *
 * Props
 *   id          — optional control id; also used to derive the description id
 *   label       — visible label text (required)
 *   helperText  — optional supporting description shown below the control
 *   error       — optional error message; takes priority over helperText
 *   required    — forwarded as the native required attribute to the control
 *   className   — additional CSS applied to the wrapper element
 *   children    — a single form control element
 */
export function FormField({
  id,
  label,
  helperText,
  error,
  required = false,
  className = '',
  children,
}) {
  const generatedId = useId()
  const hasDescription = Boolean(error || helperText)

  const child =
    Children.count(children) === 1 && isValidElement(children) ? children : null
  const isSupportedChild = Boolean(child && child.type !== Fragment)

  if (import.meta.env?.DEV && !isSupportedChild) {
    console.warn(
      'FormField expects a single form control element child (not a fragment or multiple children). ' +
        'Label, description, and validation attributes cannot be applied automatically.',
    )
  }

  const controlId = id || child?.props.id || generatedId
  const descriptionId = `${controlId}-description`

  const enhancedChild = isSupportedChild
    ? cloneElement(child, {
        id: controlId,
        ...(hasDescription && {
          'aria-describedby': [
            child.props['aria-describedby'],
            descriptionId,
          ]
            .filter(Boolean)
            .join(' '),
        }),
        ...(error && { 'aria-invalid': 'true' }),
        ...(required && { required: true }),
      })
    : children

  return (
    <div className={['flex flex-col gap-1.5', className].filter(Boolean).join(' ')}>
      <label
        htmlFor={controlId}
        className="text-sm font-medium text-(--color-text-primary)"
      >
        {label}
        {required && (
          <>
            <span aria-hidden="true" className="ml-1 text-(--color-danger)">
              *
            </span>
            <span className="sr-only">(required)</span>
          </>
        )}
      </label>

      {enhancedChild}

      {hasDescription && (
        <p
          id={descriptionId}
          aria-live="polite"
          className={[
            'text-sm',
            error
              ? 'text-(--color-danger)'
              : 'text-(--color-text-muted)',
          ].join(' ')}
        >
          {error ?? helperText}
        </p>
      )}
    </div>
  )
}
