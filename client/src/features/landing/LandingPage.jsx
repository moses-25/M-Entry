import { ButtonLink, Container } from '../../components/index.js'

/**
 * LandingPage — the initial public entry point for M-Entry.
 *
 * This is a structural placeholder that demonstrates the design system is
 * wired up correctly (dark background, brand typography, design tokens).
 * The full attendee home and event discovery interface (WF-01) will replace
 * this content in a later issue.
 */
export function LandingPage() {
  return (
    <main className="flex flex-col flex-1">
      <section className="flex flex-col flex-1 items-center justify-center py-20">
        <Container className="text-center">
          <h1
            className="text-7xl font-black uppercase tracking-tight text-white mb-4"
          >
            M-<span className="text-(--color-brand-lime)">ENTRY</span>
          </h1>
          <p className="text-xl text-(--color-text-muted) max-w-lg mx-auto">
            Mobile event ticketing and attendee management.
          </p>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <ButtonLink to="/events">Discover events</ButtonLink>
            <ButtonLink to="/login" variant="secondary">
              Sign in
            </ButtonLink>
          </div>
        </Container>
      </section>
    </main>
  )
}
