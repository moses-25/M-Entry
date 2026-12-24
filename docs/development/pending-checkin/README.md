# Pending Usher Check-In and Ticket Scan Backend Contracts

**Status:** No usher assignment, check-in event, scan submission, scan result,
or scan history endpoint exists on `main`.\
**Frontend status:** `#226` uses clearly labeled in-memory demo assignments and
tickets in `client/src/features/checkin/mockCheckin.js` and
`client/src/features/tickets/mockTickets.js`.

The approved architecture limits check-in access to events assigned to the
signed-in usher and makes the backend authoritative for credential verification,
event match, duplicate detection, and entry acceptance. The documented
`TicketStatus` values are `issued`, `scanned`, `void`, and `refunded`; the
planned scan outcomes are `valid`, `duplicate`, `invalid_signature`,
`unknown_ticket`, `wrong_event`, and `void_ticket`.

## Proposed check-in contracts to implement and approve

Proposed endpoints (authenticated to the current user):

- `GET /me/check-in/assignments` — events the current user is assigned to work
  as an usher.
- `GET /check-in/events/{event_id}` — one assigned event and whether check-in
  is currently available.
- `POST /check-in/events/{event_id}/scans` — submit an opaque ticket credential
  payload for verification and record the service result.

Proposed scan request:

```json
{
  "payload": "opaque-server-issued-ticket-credential"
}
```

Proposed assigned event view:

```json
{
  "eventId": "evt-example",
  "title": "Example event",
  "venueName": "Example venue",
  "venueAddress": "Example address",
  "startsAt": "2027-05-15T16:00:00.000Z",
  "endsAt": "2027-05-15T21:00:00.000Z",
  "eventStatus": "published",
  "checkInAvailable": true
}
```

Proposed scan result:

```json
{
  "scanId": "scan-example",
  "result": "valid",
  "ticketId": "tkt-example",
  "scannedAt": "2027-05-15T16:12:00.000Z",
  "message": "Ticket accepted for check-in."
}
```

`ticketId` may be `null` when the service cannot identify a ticket, such as an
unknown credential, malformed signature, or wrong-event credential. The
frontend renders the service-returned `result`, `message`, and references; it
does not decide acceptance itself.

Open backend decisions that must be approved before integration:

- Exact endpoint paths, authentication requirements, response envelopes, and
  whether assignment listings are paginated. No pagination or filters are
  invented.
- Assignment source of truth, allowed staff roles, assignment revocation and
  reassignment behavior, and whether only usher-role assignments are returned.
- Which event statuses permit check-in, whether organizers can view/scan, and
  how time windows or venue time zones affect `checkInAvailable`. The mock
  derives availability from `PUBLISHED` status only and displays that field.
- Scan request field names, payload size limits, credential format, signing and
  key rotation (`keyId`), and how expired or clock-skewed credentials are
  reported.
- Scan result field names, HTTP status behavior for expected scan outcomes
  (whether `valid`, `duplicate`, etc. are `200` result bodies or errors), and
  any additional reason codes. The mock returns every recognized scan outcome
  as a service result body rather than a rejected promise.
- Duplicate definition (per ticket, event, device, or time window), concurrent
  scan race handling, and whether the service returns the previous scan time.
  The mock changes an `issued` ticket to `scanned` and reports later valid
  submissions for that ticket as `duplicate`.
- Audit trail, device identity, scan-log retention, and operator review for
  overrides. No scan-history UI or override control is implemented.
- Camera decoding, offline scan storage, reconnect synchronization, conflict
  resolution, and revocation of synced scans. These are not implemented.

Proposed errors:

- `401 authentication_required` when no authenticated user context is present.
- `403 checkin_access_denied` for events outside the user's usher assignments;
  do not disclose unassigned event details.
- `404 event_not_found` when an assigned event record is unavailable.
- `409 event_not_open` when scanning an assigned event that is not currently
  open for check-in.
- `422 validation_error` with a `scanPayload` field error for an empty
  submitted credential.

## Security and credential handling

- The browser sends the opaque payload to the check-in service and renders the
  service result. It does not generate, verify, decode, or validate ticket
  signatures or entry eligibility.
- Raw QR payloads are not displayed in scan results, written to browser
  storage, or added to URLs. The mock holds the input in page state while
  editing (and clears it after a successful submission) and does not log it.
- Check-in views and services are scoped to the signed-in user's assignments.
  UI navigation/route guards are convenience only; backend authorization remains
  authoritative.
- Offline scanning is intentionally unsupported in this issue. When the browser
  is offline, the UI disables scanning and states that no scan has been queued
  or accepted. Reconnecting is required before a scan can be confirmed.
- Camera QR decoding is not connected yet; manual opaque payload entry is
  provided for mock verification with explicit disclosure.

## Current frontend behavior

- Usher navigation exposes **Overview** at `/app` and **Assigned check-in** at
  `/app/check-in`. The event check-in route is `/app/check-in/:eventId`.
- Assigned-events page: loading, error/retry, empty, and assigned-event cards;
  check-in availability and event status come from the service view.
- Event check-in page: loading, access-denied/unavailable/error states; closed
  events show an unavailable message without a scanner form. Open assigned
  events show a payload form and a live-result panel.
- Scan feedback: loading state, accessible validation/error messages, offline
  notice with disabled controls, and result card with semantic status/alert
  behavior, result label, message, scan reference, optional ticket reference,
  and service timestamp.
- Demo assignment: usher `brian.ochieng@example.com` (`mock-user-4`) is assigned
  to `evt-rooftop-sessions`. Other users or events return no assignment or
  `403`. Assignments, scans, and ticket status changes clear on reload.

### Mock manual test credentials

These are explicit non-production demo values used only by the in-memory mock
store; they are not valid for real entry.

- Rooftop Sessions issued tickets:
  - `m-entry-demo-ticket:tkt-wallet-1001:mock-server-issued-not-valid-9101`
  - `m-entry-demo-ticket:tkt-wallet-1002:mock-server-issued-not-valid-9102`
- Rooftop Sessions refunded ticket (returns `void_ticket`):
  - `m-entry-demo-ticket:tkt-wallet-1003:mock-server-issued-not-valid-9103`
- Ticket for another event (returns `wrong_event`):
  - `m-entry-demo-ticket:tkt-lamu-legacy-9201:mock-server-issued-not-valid-9201`
- Any other `m-entry-demo-ticket:...` value returns `invalid_signature`; arbitrary
  other text returns `unknown_ticket`.
- Cancelling `evt-rooftop-sessions` through the organizer lifecycle makes the
  assigned event show `checkInAvailable: false` and scan submission return
  `409 event_not_open`.

## Frontend switch-over checklist

1. Approve assignment/check-in/scan endpoints, schemas, result codes, and event
   eligibility rules.
2. Replace `listMyCheckInAssignments`, `getAssignedCheckInEvent`, and
   `submitMockScan` with centralized API client calls, preserving authorization
   and error mapping.
3. Implement camera QR decoding and approved device/offline requirements only
   after security and synchronization contracts exist; remove the manual-entry
   limitation and mock notices.
4. Connect ticket status updates and scan audit/history presentation to backend
   contracts; remove mock assignments, demo credentials, and seed scan data for
   production review builds.
