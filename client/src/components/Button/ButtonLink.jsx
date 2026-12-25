import { Link } from 'react-router'
import { getButtonClassName } from './buttonStyles.js'

export function ButtonLink({
  children,
  variant = 'primary',
  size = 'md',
  className = '',
  ...props
}) {
  return (
    <Link
      className={getButtonClassName({ variant, size, className })}
      {...props}
    >
      {children}
    </Link>
  )
}
