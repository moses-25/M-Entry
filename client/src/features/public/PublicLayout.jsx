import { Link } from 'react-router'
import { ButtonLink, Container, SkipLink } from '../../components/index.js'

export function PublicLayout({ children }) {
  return (
    <div className="flex min-h-screen flex-col">
      <SkipLink />
      <header className="border-b border-(--color-border-subtle)">
        <Container className="flex flex-wrap items-center justify-between gap-4 py-4">
          <Link
            to="/"
            className="text-2xl font-black uppercase tracking-tight text-(--color-text-primary)"
          >
            M-<span className="text-(--color-brand-lime)">ENTRY</span>
          </Link>
          <nav aria-label="Public navigation">
            <ul className="flex flex-wrap items-center gap-3 sm:gap-5">
              <li>
                <Link
                  to="/events"
                  className="text-sm font-medium text-(--color-text-primary) underline-offset-4 hover:text-(--color-brand-lime) hover:underline"
                >
                  Discover events
                </Link>
              </li>
              <li>
                <ButtonLink to="/login" variant="secondary" size="sm">
                  Sign in
                </ButtonLink>
              </li>
              <li>
                <ButtonLink to="/register" size="sm">
                  Create account
                </ButtonLink>
              </li>
            </ul>
          </nav>
        </Container>
      </header>

      <main
        id="main-content"
        tabIndex={-1}
        className="flex-1 py-8 focus:outline-none sm:py-12"
      >
        <Container>{children}</Container>
      </main>

      <footer className="border-t border-(--color-border-subtle) py-6">
        <Container>
          <p className="text-sm text-(--color-text-muted)">
            M-Entry — mobile event ticketing and attendee management.
          </p>
        </Container>
      </footer>
    </div>
  )
}
