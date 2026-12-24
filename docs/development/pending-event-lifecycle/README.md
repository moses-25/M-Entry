# Pending Event Publishing and Lifecycle Backend Contracts

**Status:** Backend event lifecycle endpoints are not implemented on `main`.\
**Frontend status:** `#221` uses clearly labeled in-memory mock event
transitions in `client/src/features/events/mockEvents.js`.

No FastAPI route or OpenAPI contract exposes publish, unpublish, cancel, or
complete actions yet. Issue `#221` requires unsupported capabilities to be
documented as dependencies rather than treated as production behavior. The mock
exists to exercise the organizer workflow and must be replaced when backend
contracts are approved.

The approved class model defines `EventStatus` as `draft`, `published`,
`cancelled`, or `completed`, and lists `EventService.publishEvent`,
`cancelEvent`, and `completeEvent` operations. The project user story also says
organizers can unpublish events, but the approved enum has no separate
`UNPUBLISHED` state and the class service list has no explicit `unpublishEvent`
operation.

## Proposed lifecycle transitions

The mock uses this transition table pending backend confirmation:

| Current status | Action | Proposed result |
| --- | --- | --- |
| `DRAFT` | publish | `PUBLISHED` |
| `DRAFT` | cancel | `CANCELLED` |
| `PUBLISHED` | unpublish | `DRAFT` |
| `PUBLISHED` | complete | `COMPLETED` |
| `PUBLISHED` | cancel | `CANCELLED` |
| `CANCELLED` | any | rejected as invalid transition |
| `COMPLETED` | any | rejected as invalid transition |

Open decisions requiring approval:

- Whether unpublishing a published event returns it to `DRAFT` or needs a new
  status in the approved enum.
- Whether unpublishing is allowed after ticket sales, held inventory, or orders
  already exist, and what happens to those records.
- Whether publishing requires at least one ticket category, a future start
  time, or other readiness checks. The mock does not invent those preconditions.
- Whether completion is an organizer action, an automatic time-based action, or
  restricted to events whose end time has passed. The mock always allows
  `PUBLISHED -> COMPLETED` for demonstration and does not check the clock.
- Whether cancelling a draft or completed event is allowed by the final backend
  policy. The mock allows cancelling drafts and published events only.
- Whether audit/history records are required for lifecycle changes.

## Proposed endpoint contract to implement and approve

Paths and methods are proposals only and do not exist on the backend:

- `POST /organizations/{organization_id}/events/{event_id}/publish`
- `POST /organizations/{organization_id}/events/{event_id}/unpublish`
- `POST /organizations/{organization_id}/events/{event_id}/cancel`
- `POST /organizations/{organization_id}/events/{event_id}/complete`

Each proposed response returns the updated event representation documented in
`docs/development/pending-events/README.md`. The frontend displays the returned
status and does not optimistically apply status changes.

Proposed errors:

- `409 invalid_event_transition` when the current status does not allow the
  operation.
- `403` for revoked, suspended, or inactive organization access.
- `404` when the event is missing from the scoped organization.

Authorization remains a backend responsibility. Owner and Manager workspaces
both expose organizer lifecycle controls in the mock; backend policy may narrow
that distinction.

## Current frontend behavior

- Event detail pages include an Event actions card showing only transitions
  available for the current event status.
- Every lifecycle action requires explicit confirmation in an inline panel.
  Publish, unpublish, complete, and cancel show their own explanatory text and
  confirmation labels.
- While an action is running, the confirm control shows a loading state and
  other status actions are unavailable until the request settles.
- A successful transition replaces the displayed event with the returned
  server-style event, updates the status badge and action buttons, and shows a
  success message. Invalid transitions and other failures leave the previous
  status in place and show an error message.
- Cancelled and completed events show no lifecycle actions and remain
  read-only for editing and ticket categories. Returning to the organizer list
  reloads from the shared in-memory store, so the list reflects the new status.
- Confirmation panels and action feedback move keyboard focus to the new
  controls or message and include dismiss controls.
- All transitions in this issue are mock-backed and clear on reload.

## Frontend switch-over checklist

1. Approve the final transition table, endpoint names, and readiness rules.
2. Replace mock lifecycle calls with the centralized API client and remove
   optimistic-free mock state updates in favor of real returned event data.
3. Map backend error codes and field errors to the existing confirmation
   feedback states.
4. Remove mock-specific lifecycle notices and seed statuses from production
   review builds.
5. Add integration tests for invalid transitions, concurrent status changes,
   revoked permissions, and list/detail refresh after real API responses.
