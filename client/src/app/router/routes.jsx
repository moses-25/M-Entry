import { AppShell } from '../../features/app-shell/AppShell.jsx'
import { CapabilityRoute } from '../../features/app-shell/CapabilityRoute.jsx'
import { DashboardPage } from '../../features/app-shell/DashboardPage.jsx'
import { LoginPage } from '../../features/auth/LoginPage.jsx'
import { ProtectedRoute } from '../../features/auth/ProtectedRoute.jsx'
import { RegisterPage } from '../../features/auth/RegisterPage.jsx'
import { CheckoutPage } from '../../features/checkout/CheckoutPage.jsx'
import { CheckInEventPage } from '../../features/checkin/CheckInEventPage.jsx'
import { CheckInEventsPage } from '../../features/checkin/CheckInEventsPage.jsx'
import { EventDetailPage } from '../../features/events/EventDetailPage.jsx'
import { EventFormPage } from '../../features/events/EventFormPage.jsx'
import { EventListPage } from '../../features/events/EventListPage.jsx'
import { OrganizerRoute } from '../../features/events/OrganizerRoute.jsx'
import { TicketTiersPage } from '../../features/events/TicketTiersPage.jsx'
import { LandingPage } from '../../features/landing/LandingPage.jsx'
import { NotFoundPage } from '../../features/not-found/NotFoundPage.jsx'
import { OrdersPage } from '../../features/orders/OrdersPage.jsx'
import { PublicEventDetailPage } from '../../features/public/PublicEventDetailPage.jsx'
import { PublicEventListPage } from '../../features/public/PublicEventListPage.jsx'
import { TicketDetailPage } from '../../features/tickets/TicketDetailPage.jsx'
import { TicketWalletPage } from '../../features/tickets/TicketWalletPage.jsx'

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
    path: '/events',
    element: <PublicEventListPage />,
  },
  {
    path: '/events/:eventId',
    element: <PublicEventDetailPage />,
  },
  {
    path: '/events/:eventId/checkout',
    element: <CheckoutPage />,
  },
  {
    path: '/login',
    element: <LoginPage />,
  },
  {
    path: '/register',
    element: <RegisterPage />,
  },
  {
    path: '/app',
    element: (
      <ProtectedRoute>
        <AppShell />
      </ProtectedRoute>
    ),
    children: [
      {
        index: true,
        element: <DashboardPage />,
      },
      {
        path: 'tickets',
        element: (
          <CapabilityRoute capability="personalTickets">
            <TicketWalletPage />
          </CapabilityRoute>
        ),
      },
      {
        path: 'tickets/:ticketId',
        element: (
          <CapabilityRoute capability="personalTickets">
            <TicketDetailPage />
          </CapabilityRoute>
        ),
      },
      {
        path: 'check-in',
        element: (
          <CapabilityRoute capability="assignedCheckIn">
            <CheckInEventsPage />
          </CapabilityRoute>
        ),
      },
      {
        path: 'check-in/:eventId',
        element: (
          <CapabilityRoute capability="assignedCheckIn">
            <CheckInEventPage />
          </CapabilityRoute>
        ),
      },
      {
        path: 'events',
        element: (
          <OrganizerRoute>
            <EventListPage />
          </OrganizerRoute>
        ),
      },
      {
        path: 'events/new',
        element: (
          <OrganizerRoute>
            <EventFormPage />
          </OrganizerRoute>
        ),
      },
      {
        path: 'events/:eventId',
        element: (
          <OrganizerRoute>
            <EventDetailPage />
          </OrganizerRoute>
        ),
      },
      {
        path: 'events/:eventId/edit',
        element: (
          <OrganizerRoute>
            <EventFormPage />
          </OrganizerRoute>
        ),
      },
      {
        path: 'events/:eventId/ticket-tiers',
        element: (
          <OrganizerRoute>
            <TicketTiersPage />
          </OrganizerRoute>
        ),
      },
      {
        path: 'orders',
        element: (
          <OrganizerRoute>
            <OrdersPage />
          </OrganizerRoute>
        ),
      },
    ],
  },
  {
    path: '*',
    element: <NotFoundPage />,
  },
]
