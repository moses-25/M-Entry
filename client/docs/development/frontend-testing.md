# Frontend Testing

The client has two complementary automated test layers, both run by
`npm test` from `client/`:

- `npm run test:unit` — Node's built-in test runner (`node --test`) exercises
  pure validation, presentation, centralized API-client, and in-memory
  mock-service boundaries.
- `npm run test:dom` — Vitest with a `jsdom` environment and
  `@testing-library/react` renders shared components, route-table
  integrations, the backend status card, and critical user workflows.

Vitest only includes `src/**/*.dom.test.{js,jsx}` so it does not pick up the
existing `node:test` files. Shared/layout tests use JSX; service and route-table
tests stay as plain JavaScript modules.

## What each layer covers

- **Unit and mock-service tests**: authentication validation/session behavior,
  organization roles and switching, event validation/lifecycle, ticket tiers,
  orders, public projections, checkout/payment states, ticket wallet privacy,
  and usher scan results. Mock stores are reset between tests.
- **Shared component tests**: native button/loading semantics, router link
  targets, card/section markup, spinner status labels, and `FormField` label,
  required, error, helper, `aria-describedby`, and `aria-invalid` wiring.
- **Route-table tests**: public event/checkout deep links, nested `/app` routes
  including ticket and usher check-in paths, and the catch-all not-found route.
- **Dashboard API integration test**: stubs `fetch` at the network boundary to
  verify the real `/health` and `/ready` contract mapping, documented readiness
  `503` handling, retry, and independent failure reporting.
- **Production serving configuration test**: verifies the Dockerfile build-time
  API URL boundary, `.dockerignore` exclusion of local env files, Nginx SPA
  fallback/caching/api-proxy directives, and Compose production profile settings.
  Live Docker image and Nginx serving checks are recorded in the
  [Frontend Docker Environment](frontend-docker-environment.md) guide.
- **Workflow tests**: mount the real route table with `createMemoryRouter` and
  the application providers using the in-memory mock services:
  - protected ticket deep link redirects to login, then reopens the requested
    ticket and renders only the mock server-supplied QR credential;
  - public discovery excludes unpublished/cancelled events, opens event detail,
    and starts a checkout showing an explicitly pending payment state;
  - assigned usher scans a ticket, receives accepted then duplicate feedback,
    does not see raw payloads in results, and gets offline scanning disabled.

## Boundaries

- Tests use deterministic fixtures and in-memory services; they do not prove
  backend behavior or replace backend contract tests.
- Only the dashboard health/readiness test stubs network `fetch`. Other feature
  tests run against documented mock services because the corresponding backend
  endpoints do not exist on `main`.
- Workflow tests use real `setTimeout` delays from the mock services (hundreds of
  milliseconds per request) and generous `findBy`/`waitFor` timeouts. Keep
  asynchronous assertions wrapped in Testing Library queries rather than fixed
  sleeps.
- Install dependencies with `npm install` in `client/` before running tests.
  `jsdom`, `@testing-library/react`, `@testing-library/dom`, and `vitest` are
  development dependencies; no production dependencies are added for tests.

## Commands

```bash
cd client
npm run lint
npm test
npm run test:unit
npm run test:dom
npm run build
```
