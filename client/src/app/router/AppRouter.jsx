import { BrowserRouter, useRoutes } from 'react-router'
import { routes } from './routes.jsx'

function AppRoutes() {
  return useRoutes(routes)
}

/**
 * AppRouter owns the BrowserRouter instance and renders the declarative
 * route tree. Route definitions live in routes.jsx to keep this file
 * focused on the router setup.
 */
export function AppRouter() {
  return (
    <BrowserRouter>
      <AppRoutes />
    </BrowserRouter>
  )
}
