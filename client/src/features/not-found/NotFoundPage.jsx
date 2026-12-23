import { Link } from 'react-router'
import { Container } from '../../components/index.js'

/**
 * NotFoundPage — rendered for any path that does not match a defined route.
 *
 * The "Return to home" action is a navigation link styled as a primary
 * button. It uses a plain <Link> with button-equivalent styling rather
 * than nesting a <Button> element inside a <Link>, which would create
 * invalid nested interactive semantics (<a> inside <a>/<button>).
 */
export function NotFoundPage() {
  return (
    <main className="flex flex-col flex-1 items-center justify-center py-20">
      <Container className="text-center max-w-md">
        <p
          className="font-display text-7xl font-black text-(--color-brand-lime) mb-4"
          aria-hidden="true"
        >
          404
        </p>
        <h1 className="text-3xl font-extrabold text-white mb-3">
          Page not found
        </h1>
        <p className="text-(--color-text-muted) mb-8">
          The page you are looking for does not exist.
        </p>
        {/*
          Render a Link styled to match the primary Button variant.
          This avoids <a><button> nesting while preserving the visual
          appearance and the navigation destination.
        */}
        <Link
          to="/"
          className={[
            'inline-flex items-center justify-center gap-2',
            'h-10 px-4',
            'rounded-(--radius-md)',
            'bg-(--color-brand-lime) text-(--color-text-inverse)',
            'text-base font-semibold',
            'border border-transparent',
            'transition-colors duration-(--duration-fast)',
            'hover:bg-(--color-lime-hover)',
            'active:bg-(--color-lime-active)',
            'select-none no-underline',
            'hover:no-underline',
          ].join(' ')}
        >
          Return to home
        </Link>
      </Container>
    </main>
  )
}
