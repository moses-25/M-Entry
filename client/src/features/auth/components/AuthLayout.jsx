import { Link } from 'react-router'
import { Card, Container, SkipLink } from '../../../components/index.js'

export function AuthLayout({
  eyebrow,
  title,
  titleAccent,
  description,
  children,
  footer,
}) {
  return (
    <>
      <SkipLink />
      <main
        id="main-content"
        tabIndex={-1}
        className="relative flex min-h-svh flex-1 items-center overflow-hidden py-10 focus:outline-none sm:py-16"
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-24 top-16 hidden h-72 w-72 rotate-12 border border-(--color-brand-cobalt)/40 lg:block"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -left-16 bottom-10 hidden h-40 w-40 -rotate-12 bg-(--color-brand-cobalt)/10 lg:block"
        />

        <Container>
          <div className="relative mx-auto grid max-w-5xl gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,26rem)] lg:items-center lg:gap-16">
            <header>
              <Link
                to="/"
                aria-label="M-Entry home"
                className="inline-block font-display text-3xl font-black uppercase tracking-tight text-(--color-white) hover:no-underline"
              >
                M-<span className="text-(--color-brand-lime)">ENTRY</span>
              </Link>

              <div
                aria-hidden="true"
                className="mt-8 mb-6 h-1 w-16 bg-(--color-brand-cobalt)"
              />

              <p className="mb-3 text-xs font-semibold uppercase tracking-[0.2em] text-(--color-brand-lime)">
                {eyebrow}
              </p>
              <h1 className="mb-4 font-display font-black uppercase leading-[0.95] tracking-tight text-(--color-white) text-(--text-display-lg)">
                {title}
                {titleAccent && (
                  <>
                    {' '}
                    <span className="text-(--color-brand-lime)">
                      {titleAccent}
                    </span>
                  </>
                )}
              </h1>
              <p className="max-w-md text-base text-(--color-text-muted) sm:text-lg">
                {description}
              </p>
            </header>

            <Card padding="md" className="w-full">
              {children}
              {footer && (
                <div className="mt-6 border-t border-(--color-border-subtle) pt-5 text-sm text-(--color-text-muted)">
                  {footer}
                </div>
              )}
            </Card>
          </div>
        </Container>
      </main>
    </>
  )
}
