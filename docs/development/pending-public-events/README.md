# Pending Public Event Discovery and Detail Backend Contracts

**Status:** No public event listing or published-event detail endpoint is
implemented on `main`.\
**Frontend status:** `#223` uses labeled in-memory demo records in
`client/src/features/public/mockPublicEvents.js`.

The backend exposes only `/`, `/health`, and `/ready`, so no approved public
event discovery contract, response shape, filter syntax, or pagination exists.
The mock reads the shared mock event store and projects only events currently
in `PUBLISHED` status. Publishing, unpublishing, or cancelling an event in the
organizer mock updates public discovery immediately within the same session.

## Proposed read contracts to implement and approve

Proposed endpoints:

- `GET /public/events`
- `GET /public/events/{event_id}`

The public representation currently exposed by the mock is:

```json
{
  "eventId": "evt-example",
  "title": "Example public event",
  "description": "Event description",
  "venueName": "Venue name",
  "venueAddress": "Venue address",
  "startsAt": "2027-05-15T16:00:00.000Z",
  "endsAt": "2027-05-15T21:00:00.000Z"
}
```

The paths, envelope, and field names are proposals only. The mock list is
sorted by start time ascending. Draft, cancelled, completed, and unknown events
are treated as unavailable and return a `404` error when no longer public.

Open backend decisions:

- Exact endpoint paths, response envelope, date formatting rules, and whether
  organizer display name or public organization details are included.
- Whether ended or completed events remain publicly viewable in an archive.
- Whether public discovery supports pagination, date/category/search filters,
  or location sorting. No filter or pagination controls are shown because no
  query contract is approved; the mock renders the complete published snapshot.
- Whether public event details include ticket categories, prices, sale windows,
  live availability, or inventory holds. The public detail page deliberately
  shows no fabricated prices or capacities; `#224` exposes mock checkout
  options only inside the clearly labeled pending checkout experience, and
  states that ticketing contracts are pending.
- Whether public discovery requires anti-abuse/rate-limiting metadata or caching
  headers.
- Whether draft/cancelled event identifiers should return `404` or a generic
  unavailable response. The frontend handles `404` as unavailable and other
  failures as retryable errors.

## Current frontend behavior

- Public routes `/events` and `/events/:eventId` use a shared public layout with
  links to discover events, sign in, and create an account.
- The landing page links to public discovery.
- Discovery loading, error/retry, empty, and event-list states are implemented.
  Cards show only event title, date/time range, venue, description, and a
  detail link.
- Detail loading, unavailable/not-found, error/retry, and published-event
  states are implemented. Details show title, when, where, and description.
- No search, filters, ticket prices, purchase controls, or fabricated payment
  flows are presented because their backend contracts are absent.
- Both pages clearly identify the data as in-memory mock data that clears on
  reload.

## Privacy and trust boundary

Public payloads omit internal organization IDs, lifecycle status, creation and
update timestamps, staff assignments, signing keys, and unpublished event data.
FastAPI remains authoritative for which events are public and which fields may
be exposed. The frontend does not infer publication from organizer records in
production.

## Frontend switch-over checklist

1. Approve public list/detail routes and response schemas.
2. Replace `listPublicEvents` and `getPublicEvent` with the centralized API
   client; remove the internal mock event-record bridge.
3. Add server-driven pagination and filters only after query contracts exist.
4. Integrate public ticket categories/availability when those endpoints are
   approved.
5. Remove mock notices and seed records for production review builds.
