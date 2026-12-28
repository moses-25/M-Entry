import { ButtonLink, Container, SkipLink } from '../../components/index.js'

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
    <>
      <SkipLink />
      <main
        id="main-content"
        tabIndex={-1}
        className="flex min-h-svh flex-1 flex-col focus:outline-none"
      >
        <section className="flex flex-1 flex-col items-center justify-center py-20">
          <Container className="text-center">
            <h1 className="mb-4 font-display text-display-lg font-black uppercase leading-[0.95] tracking-tight text-(--color-white)">
              M-<span className="text-(--color-brand-lime)">ENTRY</span>
            </h1>
            <p className="mx-auto max-w-lg text-xl text-(--color-text-muted)">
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
    </>
  )
}
