/**
 * fieldStyles — shared visual grammar for all form control primitives.
 *
 * Provides class-string helpers consumed by Input, Textarea, and Select.
 * Centralising the logic here means that future controls (checkbox, radio
 * wrapper, combobox) inherit the same surface, border, focus, error and
 * disabled treatment automatically.
 *
 * Colour / contrast notes (WCAG 2.2 AA)
 *   Default border  #6B7280 (--color-border-control) on #181A20 raised bg
 *     → non-text boundary indicator; cobalt hover/focus shift signals intent
 *   Focus border    #1E6FE8 (--color-cobalt-border) on #181A20 → 2.49:1
 *     → border is a secondary cue; the primary keyboard indicator is the
 *        global :focus-visible Acid Lime outline (2px, offset 2px) which
 *        gives #D4FF24 on the surrounding surface at >>3:1 ✓
 *   Error border    #EF4444 (--color-danger) on #181A20 → 4.94:1 ✓
 *   Disabled        50% opacity applied to entire control — readable
 *                   placeholder text retains relative contrast relationship
 *
 * Token usage
 *   Surface       --color-surface-raised  (#181A20)
 *   Text          --color-text-primary    (#F4F4F5)
 *   Placeholder   --color-text-muted      (#A1A1AA)
 *   Border rest   --color-border-control  (#6B7280)
 *   Border hover  --color-cobalt-border   (#1E6FE8)
 *   Border focus  --color-cobalt-border   (#1E6FE8)   + global lime ring
 *   Border error  --color-danger          (#EF4444)
 *   Duration      --duration-fast         (150ms)
 *
 * Public API
 *   getFieldClassName({ error, className })
 *     Returns the class string for <input> and <textarea> elements.
 *
 *   getSelectClassName({ error, className })
 *     Returns the class string for <select> elements.
 *     Includes appearance-none so a consistent chevron can be provided
 *     by the consuming component (background-image or icon overlay).
 *     The global :focus-visible lime ring and native keyboard behaviour
 *     (arrow keys, type-ahead) are preserved — do not suppress outline.
 */

/** Shared base classes used by both input/textarea and select. */
const baseField = [
  'w-full',
  'rounded-(--radius-md)',
  'bg-(--color-surface-raised)',
  'text-(--color-text-primary)',
  'text-base font-normal',
  'placeholder:text-(--color-text-muted)',
  'border',
  'transition-colors duration-(--duration-fast)',
  'disabled:opacity-50 disabled:cursor-not-allowed',
].join(' ')

/**
 * Returns the full class string for an <input> or <textarea> element.
 *
 * @param {object}  options
 * @param {boolean} [options.error=false]     — applies danger border and
 *                                              is paired with aria-invalid
 * @param {string}  [options.className='']    — additional caller classes
 */
export function getFieldClassName({ error = false, className = '' } = {}) {
  return [
    baseField,
    'h-10 px-3',
    error
      ? 'border-(--color-danger) hover:border-(--color-danger) focus:border-(--color-danger)'
      : 'border-(--color-border-control) hover:border-(--color-cobalt-border) focus:border-(--color-cobalt-border)',
    className,
  ]
    .filter(Boolean)
    .join(' ')
}

/**
 * Returns the full class string for a <textarea> element.
 * Uses py-2 instead of the fixed h-10 so the control respects its rows prop.
 *
 * @param {object}  options
 * @param {boolean} [options.error=false]
 * @param {string}  [options.className='']
 */
export function getTextareaClassName({ error = false, className = '' } = {}) {
  return [
    baseField,
    'px-3 py-2',
    error
      ? 'border-(--color-danger) hover:border-(--color-danger) focus:border-(--color-danger)'
      : 'border-(--color-border-control) hover:border-(--color-cobalt-border) focus:border-(--color-cobalt-border)',
    className,
  ]
    .filter(Boolean)
    .join(' ')
}

/**
 * Returns the full class string for a <select> element.
 *
 * appearance-none removes the native OS chrome so the control matches the
 * M-Entry surface language. The consuming component is responsible for
 * providing a visible chevron (background-image SVG or positioned icon).
 *
 * Native <select> keyboard behaviour (arrow keys, type-ahead, Tab) and the
 * global :focus-visible Acid Lime outline are both preserved — do not add
 * outline-none or focus:outline-none here.
 *
 * cursor-pointer signals interactivity consistent with the button pattern.
 *
 * @param {object}  options
 * @param {boolean} [options.error=false]
 * @param {string}  [options.className='']
 */
export function getSelectClassName({ error = false, className = '' } = {}) {
  return [
    baseField,
    'h-10 px-3',
    'appearance-none',
    'cursor-pointer',
    error
      ? 'border-(--color-danger) hover:border-(--color-danger) focus:border-(--color-danger)'
      : 'border-(--color-border-control) hover:border-(--color-cobalt-border) focus:border-(--color-cobalt-border)',
    className,
  ]
    .filter(Boolean)
    .join(' ')
}
