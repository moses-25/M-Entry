import { Link } from 'react-router'
import { Container, SkipLink } from '../../components/index.js'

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
    <>
      <SkipLink />
      <main
        id="main-content"
        tabIndex={-1}
        className="flex min-h-svh flex-1 flex-col items-center justify-center px-4 py-20 focus:outline-none"
      >
        <Container className="max-w-md text-center">
          <p
            className="mb-4 font-display text-(--text-display-lg) font-black text-(--color-brand-lime)"
            aria-hidden="true"
          >
            404
          </p>
          <h1 className="mb-3 text-3xl font-extrabold text-(--color-white)">
            Page not found
          </h1>
          <p className="mb-8 text-(--color-text-muted)">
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
    </>
  )
}
