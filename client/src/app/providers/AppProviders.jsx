/**
 * AppProviders is the central composition boundary for all application-level
 * React context providers. Nest additional providers here as features require
 * them (e.g. a theme provider or future authentication providers).
 *
 * Keep this file intentionally lightweight — add providers only when a
 * concrete feature requires them.
 */
export function AppProviders({ children }) {
  return <>{children}</>
}
