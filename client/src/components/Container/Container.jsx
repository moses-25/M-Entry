/**
 * Container — centred max-width layout wrapper.
 *
 * Applies consistent horizontal padding and the project's standard
 * max-width constraint. Use to wrap page-level content sections.
 *
 * Props
 *   as        — rendered HTML element (default: "div")
 *   className — additional CSS classes
 *   children  — content
 */
export function Container({ as: Tag = 'div', className = '', children, ...props }) {
  return (
    <Tag
      className={[
        'w-full',
        'max-w-(--container-max)',
        'mx-auto',
        'px-(--container-padding)',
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
