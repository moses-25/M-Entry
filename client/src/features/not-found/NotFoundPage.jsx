import { ButtonLink, Container, SkipLink } from '../../components/index.js'

/**
 * NotFoundPage — rendered for any path that does not match a defined route.
 *
 * The "Return to home" action uses ButtonLink, which renders a router Link
 * with button-equivalent styling instead of nesting interactive elements.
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
            className="mb-4 font-display text-display-lg font-black text-(--color-brand-lime)"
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
          <ButtonLink to="/">Return to home</ButtonLink>
        </Container>
      </main>
    </>
  )
}
