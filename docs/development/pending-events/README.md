# Pending Event Backend Implementation

**Status:** Backend event APIs are not implemented on `main`.\
**Frontend status:** `#219` uses a clearly labeled in-memory mock event service in
`client/src/features/events/mockEvents.js`.

The repository currently exposes only `/`, `/health`, and `/ready` from FastAPI
(`server/app/main.py`). The backend API, schema, and service packages contain no
event routes, payload schemas, models, or authorization implementation.

The approved class model defines an `Event` owned by one `Organization` with a
`draft`, `published`, `cancelled`, or `completed` lifecycle, and describes event
operations including create, edit, publish, cancel, complete, manage ticket
tiers, and assign ushers. This issue implements only organizer event listing,
detail, creation, and editing.

## Proposed endpoint contract to implement and approve

The paths, methods, and JSON field names below are proposals only. They do not
exist on the backend and require review before implementation.

### `GET /organizations/{organization_id}/events`

Returns events belonging to the active organization, ordered by start time.

Proposed response:

```json
{
  "events": [
    {
      "event_id": "uuid",
      "organization_id": "uuid",
      "title": "Nairobi Sound Night",
      "description": "A live showcase of Nairobi bands.",
      "venue_name": "The Alchemist Bar",
      "venue_address": "Parklands, Nairobi",
      "starts_at": "2027-03-20T18:00:00Z",
      "ends_at": "2027-03-20T23:00:00Z",
      "status": "DRAFT",
      "created_at": "2026-12-01T09:00:00Z",
      "updated_at": "2026-12-18T14:30:00Z"
    }
  ]
}
```

### `POST /organizations/{organization_id}/events`

Proposed request payload:

```json
{
  "title": "Acoustic Sundowner",
  "description": "Intimate acoustic performances at sunset.",
  "venue_name": "Karura Forest",
  "venue_address": "Limuru Road, Nairobi",
  "starts_at": "2027-06-12T15:00:00Z",
  "ends_at": "2027-06-12T19:00:00Z"
}
```

New events start as `DRAFT`; creation does not publish an event. The backend, not
the frontend, assigns the event identifier, organization scope, status, and
timestamps.

### `GET /organizations/{organization_id}/events/{event_id}`

Returns the scoped event detail using the same event representation as the list
response. An event belonging to another organization must behave as not found
for the current organization context.

### Update endpoint

Proposed: `PATCH /organizations/{organization_id}/events/{event_id}` with the
same editable fields as creation. The HTTP method and whether omitted fields
are preserved or the payload is replaced must be confirmed against the backend
API convention. The current mock edits all six editable fields at once and
rejects updates for `CANCELLED` and `COMPLETED` events with `409`.

Open decisions requiring approval:

- Response field naming: snake_case above vs the frontend's camelCase view.
- Whether the update endpoint is `PATCH` or `PUT`.
- Whether list responses support pagination, status filters, or search later;
  no filtering or pagination controls are shown until the API supports them.
- Event time zone semantics. The mock converts browser local form input to ISO
  UTC instants and displays instants in the browser's local time.
- The backend's authoritative editability rule for each lifecycle status.
- Whether duplicate event titles are allowed (the mock allows them).
- The error payload schema and stable machine-readable error codes.

## Proposed validation and error behavior

The frontend and mock mirror these proposed rules pending the real OpenAPI
contract:

- `title`: required, trimmed, 160 characters maximum.
- `description`: optional, trimmed, 2000 characters maximum.
- `venue_name`: required, trimmed, 160 characters maximum.
- `venue_address`: required, trimmed, 255 characters maximum.
- `starts_at` and `ends_at`: required valid date-time values.
- `ends_at` must be later than `starts_at`.

Field validation failures return `422` with field errors. The mock maps those
errors back to form fields, focuses the first invalid field, and preserves the
form values. Other expected errors:

- `403` for revoked, suspended, or inactive organization access.
- `404` for an event missing from the scoped organization.
- `409` when editing a cancelled or completed event.

## Organization scoping and authorization

Every mock event call requires an active membership through the mock
organization service, so removed or unknown memberships receive `403`. Event
records are filtered by the requested organization identifier.

Navigation and route gating reflect the role context for usability only. FastAPI
must validate authentication, organization membership, and event permissions on
every request. The mock route gate redirects users without event-operation
context to `/app`.

## Current mock behavior

- `grace@example.com` (Owner, Nairobi Live Collective) and
  `daniel@example.com` (Manager, Nairobi Live Collective) can list, view,
  create, and edit events for that organization.
- Nairobi Live Collective starts with three events: one `DRAFT`, one
  `PUBLISHED`, and one `CANCELLED` to exercise editable and read-only states.
- Coast Culture Group starts with no events to exercise the organizer empty
  state.
- New and edited events are held in memory only. Reloading clears event changes,
  and nothing is stored in browser storage.
- Creating an event navigates to its detail view; editing an event returns to
  the detail view, and both list and detail read from the same in-memory store.
- Ticket tiers, publishing/unpublishing, cancellation actions, attendee/order
  views, public discovery, checkout, and check-in are not implemented in this
  issue.
- On a cancelled event the edit link is hidden and the detail view is read-only.
  The mock update service also rejects edits to cancelled and completed events.

## Frontend switch-over checklist

1. Approve and implement the backend event contract, including field names,
   update method, statuses, and error schema.
2. Replace `mockEvents.js` calls with the centralized API client and approved
   scope mapping.
3. Remove the in-memory mock notices and seed data from production review builds.
4. Add integration coverage for organization scoping, server validation errors,
   editability rules, and list/detail consistency after mutations.
5. Confirm pagination/filtering behavior before adding list controls.
