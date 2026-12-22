import { BrowserRouter, Route, Routes } from 'react-router'
import { routes } from './routes.jsx'

/**
 * AppRouter owns the BrowserRouter instance and renders the declarative
 * route tree. Route definitions live in routes.jsx to keep this file
 * focused on the router setup.
 */
export function AppRouter() {
  return (
    <BrowserRouter>
      <Routes>
        {routes.map((route) => (
          <Route key={route.path} path={route.path} element={route.element} />
        ))}
      </Routes>
    </BrowserRouter>
  )
}
