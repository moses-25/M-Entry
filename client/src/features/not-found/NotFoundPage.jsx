import { Link } from 'react-router'

/**
 * NotFoundPage — rendered for any path that does not match a defined route.
 */
export function NotFoundPage() {
  return (
    <main style={{ padding: '2rem', fontFamily: 'inherit' }}>
      <h1>404 — Page not found</h1>
      <p>The page you are looking for does not exist.</p>
      <Link to="/">Return to home</Link>
    </main>
  )
}
