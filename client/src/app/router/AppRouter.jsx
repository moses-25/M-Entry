import { useEffect, useRef } from 'react'
import { BrowserRouter, useLocation, useRoutes } from 'react-router'
import { routes } from './routes.jsx'

function RouteFocusManager() {
  const { pathname } = useLocation()
  const previousPathname = useRef(pathname)

  useEffect(() => {
    if (previousPathname.current === pathname) {
      return
    }
    previousPathname.current = pathname
    document.getElementById('main-content')?.focus()
  }, [pathname])

  return null
}

/**
 * AppRouter owns the BrowserRouter instance and renders the declarative
 * route tree. Route definitions live in routes.jsx to keep this file
 * focused on the router setup.
 */
function AppRoutes() {
  return useRoutes(routes)
}

export function AppRouter() {
  return (
    <BrowserRouter>
      <RouteFocusManager />
      <AppRoutes />
    </BrowserRouter>
  )
}
