# FastAPI Integration Status and Available Contracts

This document records the backend capabilities verified in the repository when
`#227` was implemented. The frontend integrates only endpoints that exist in
`server/app/main.py`; feature workflows continue to use clearly labeled
in-memory mock data where no backend contract exists.

## Verified application endpoints

The FastAPI application currently defines only these application routes:

| Method | Path | Response shape in source | Frontend use |
| --- | --- | --- | --- |
| `GET` | `/` | `{ "message": "Welcome to M-Entry API", "status": "running" }` | Not consumed; no user-facing need |
| `GET` | `/health` | `200 { "status": "healthy" }` | Workspace dashboard backend status card |
| `GET` | `/ready` | `200 { "status": "ready", "database": "ok" }` or `503 { "status": "not_ready", "database": "unavailable" }` | Workspace dashboard backend status card |

`/health` confirms that the API process responds; it does not check the
database. `/ready` executes the backend database connectivity check and returns
`503` when that check fails. These handlers do not declare FastAPI
`response_model` schemas in the current source, so the frontend validates the
documented runtime fields and treats unexpected payloads as contract errors.

## Live integration added by `#227`

`client/src/features/integration/backendIntegration.js` uses the centralized
`apiClient` to call `/health` and `/ready` through `VITE_API_BASE_URL` (default
`/api`). With the default configuration, the browser requests `/api/health` and
`/api/ready`, which the Vite development proxy and production Nginx
configuration forward to the API's root routes.

- The integration does not send credentials, tokens, or custom authorization
  headers because no authentication transport contract exists. When the frontend
  is served from a different origin (for example a Render Static Site using
  `VITE_API_BASE_URL`), the backend `CORS_ORIGINS` setting must include that exact
  frontend origin so the browser can read the responses.
- A `200` health response must contain `status: "healthy"`; a `200` readiness
  response must contain `status: "ready"` and `database: "ok"`.
- The documented readiness `503` payload with `status: "not_ready"` and
  `database: "unavailable"` is presented as **Not ready**, not as an unexpected
  client failure.
- Network, timeout, malformed-response, and other HTTP failures are shown as
  **Unavailable** individually for each endpoint. They do not mark mock feature
  workflows as successful or block access to them.
- The dashboard card exists to make the real API connection and missing feature
  contracts explicit. It does not replace or fabricate any business workflow.

Focused tests in `backendIntegration.test.js` stub fetch at the network boundary
and verify URL/method usage, expected response handling, the readiness `503`
contract, malformed payloads, and independent failure reporting. Mocked tests
verify frontend boundary behavior only; they are not proof of backend behavior.

## Workflow capabilities not available on the backend

The following capabilities have no approved FastAPI application endpoint or
OpenAPI request/response contract. Frontend interactions remain mock-backed and
must not be represented as live backend operations.

| Workflow | Frontend implementation | Missing backend capability / pending contract |
| --- | --- | --- |
| Registration, login, session/current user, logout | `features/auth` | Account and session endpoints; authentication transport; error schema |
| Organization membership and switching | `features/organizations` | Current-user organization list, active organization detail, membership revocation |
| Organizer event list/detail/create/edit | `features/events` | Organization-scoped event CRUD endpoints and field validation schema |
| Event lifecycle actions | `features/events` lifecycle | Publish, unpublish, cancel, and complete commands with transition conflicts |
| Ticket categories and inventory | `features/events` ticket tiers | Organization/event-scoped tier CRUD, inventory accounting, conflict rules |
| Public event discovery and detail | `features/public` | Published-event list and public detail endpoints with public field projection |
| Checkout, payment initiation, and status | `features/checkout` | Order creation, inventory reservation/idempotency, payment initiation and status/confirmation contracts |
| Organizer orders and attendees | `features/orders` | Organization-scoped order, attendee, and ticket projection endpoints |
| Attendee ticket wallet and QR detail | `features/tickets` | Current-user ticket list/detail and server-issued QR presentation payload |
| Usher assignments, check-in, and scans | `features/checkin` | Assignment-scoped task list/detail and scan submission/result endpoints |
| Offline scan synchronization and camera decoding | Not implemented | Scanner device authorization, offline queue/sync/conflict endpoint contracts, and approved camera/device security design |
| Ticketing notifications | Not implemented | Notification channel and resend contracts |

Detailed proposed fields and open questions are recorded with each feature's
pending contract document under `docs/development/pending-*/README.md`.

## Integration rules for future backend work

1. Verify actual FastAPI routes and OpenAPI schemas before replacing a mock
   service; do not infer feature contracts from model names alone.
2. Define the authentication transport and authorization failure behavior first;
   the current API client intentionally does not attach tokens or cookies.
3. Replace one feature service at a time, preserving loading, empty, validation,
   conflict, unauthorized, forbidden, and server-failure states.
4. Keep server-side authorization, payment status, ticket validity, duplicate
   detection, and event lifecycle rules authoritative.
5. Add network-boundary tests using deterministic fixtures and remove the
   corresponding mock notice, demo data, and integration-status text only for
   contracts that are actually live.
6. Regenerate or review the OpenAPI contract for every endpoint and record any
   remaining unsupported capability instead of simulating success.
