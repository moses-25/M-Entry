import { LandingPage } from '../../features/landing/LandingPage.jsx'
import { NotFoundPage } from '../../features/not-found/NotFoundPage.jsx'

/**
 * Declarative route table for M-Entry.
 *
 * Adding a new route:
 *   1. Create the page component under src/features/<feature>/<FeaturePage>.jsx
 *   2. Import it here and add an entry to this array.
 *
 * Future authenticated feature routes can be organized here. Route guards
 * control frontend navigation only and do not replace backend authorization.
 */
export const routes = [
  {
    path: '/',
    element: <LandingPage />,
  },
  {
    path: '*',
    element: <NotFoundPage />,
  },
]
