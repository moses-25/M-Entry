# Pending Attendee Ticket Wallet and QR Credential Backend Contracts

**Status:** No authenticated ticket-wallet, ticket-detail, ticket-issuance, QR
credential, or ticket-retrieval endpoint exists on `main`.\
**Frontend status:** `#225` uses clearly labeled in-memory demo tickets in
`client/src/features/tickets/mockTickets.js`.

The approved class model establishes Ticket attributes `serial`, `codeHash`,
`signature`, `keyId`, `status`, event/tier/order references, and
`TicketStatus` values `issued`, `scanned`, `void`, and `refunded`. Tickets are
issued only after confirmed payment, one ticket per purchased unit. Exact
ticket API schemas and QR credential encoding are not documented in OpenAPI.

No ticket credential is generated from client-side randomness, secrets, or
browser-side business rules. The `qrcode.react` dependency only renders an
opaque payload supplied by the ticket service into an SVG QR code. The mock
service issues clear demo-only payloads (`m-entry-demo-ticket:...`) that are
explicitly labeled not valid for entry.

## Proposed read contracts to implement and approve

Proposed endpoints (authenticated to the current user):

- `GET /me/tickets` — issued ticket records scoped to the authenticated user.
- `GET /me/tickets/{ticket_id}` — one ticket detail and its server-issued QR
  presentation payload.

The mock's proposed ticket view is:

```json
{
  "ticketId": "tkt-example",
  "orderId": "ord-example",
  "eventId": "evt-example",
  "eventTitle": "Example event",
  "venueName": "Example venue",
  "venueAddress": "Example address",
  "startsAt": "2027-05-15T16:00:00.000Z",
  "endsAt": "2027-05-15T21:00:00.000Z",
  "tierId": "tier-example",
  "tierName": "General Admission",
  "status": "issued",
  "issuedAt": "2026-12-21T09:20:00.000Z",
  "qrPayload": "server-issued-opaque-ticket-credential"
}
```

`qrPayload` is `null` when the service does not return an active credential for
the ticket. In the mock, the refunded ticket has `null`; the frontend only
checks whether the backend supplied a payload, not whether the ticket is valid.

Open backend decisions:

- Exact endpoint paths, authentication requirements, pagination, and response
  envelopes. The mock returns all tickets for the user; no pagination controls
  are invented.
- QR credential format, signing/key identification (`keyId`, signature
  encoding), rotation, size limits, and whether the backend returns opaque raw
  payload text, a signed image, or a time-limited credential endpoint.
- Whether scanned, void, refunded, or cancelled-event tickets include any QR
  payload, and what status/reason fields the wallet receives.
- Whether ticket details include organizer-facing data versus attendee-safe
  fields only; the mock excludes `ownerUserId`, `serial`, `codeHash`,
  `signature`, provider data, and internal organization IDs.
- Whether a ticket can be retrieved after its event is unpublished or cancelled.
  The mock joins current event title/venue/time from the shared event store and
  returns fallbacks if an event record is missing.
- How ticket resend (`NotificationService.resend`) is exposed and rate-limited.
  No resend control is shown because no endpoint, channel, or lifecycle status
  exists yet.
- How payment confirmation triggers TicketIssuer and how ticket availability
  after checkout is polled or delivered. `#225` demo tickets are independent of
  the `#224` mock checkout orders; no ticket credential is fabricated on
  checkout success.
- Offline storage/caching and QR rotation policy for scanner verification.
  These belong to later scanner issues and are not implemented in the wallet.

Proposed errors:

- `401 authentication_required` when no authenticated user context is present.
- `404 ticket_not_found` for missing or another user's ticket, without revealing
  whether another user owns it.

## Browser validity and credential boundary

- The browser does not generate ticket credentials, private keys, signatures,
  serials, or code hashes.
- The browser does not evaluate signatures, event match, duplicate status, or
  entry eligibility. It displays the backend ticket status as a label and shows
  a QR image only when the service returns a credential payload.
- Entry decisions remain with FastAPI and authorized scanners.
- Demo QR codes visibly say **“Demo QR credential — not valid for entry”** and
  encode mock strings. They are not real admission proof.
- Production QR payloads should be treated as bearer credentials: avoid logging,
  analytics capture, URL query placement, third-party QR image services, or
  browser persistence unless the approved security contract permits it. The
  mock uses no external QR image service.

## Current frontend behavior

- Attendee navigation exposes **My tickets** at `/app/tickets`; the ticket
  detail route is `/app/tickets/:ticketId`.
- The wallet has loading, error/retry, empty (with public discovery link), and
  ticket-list states. Cards show event, status, date/venue, category, and issue
  time; list responses omit QR credential payloads so active credentials are
  delivered only by the detail response.
- Ticket detail has loading, not-found, error/retry, credential-unavailable, and
  credential-available states. It shows event metadata, ticket/order references,
  ticket status, and a QR rendered from the service payload.
- A privacy/status note states that the wallet does not verify signatures or
  decide entry validity.
- Mock tickets belong to demo attendee `amina@example.com` and clear on reload.
  Other signed-in users see an empty wallet; another user's ticket reference
  returns `404`. No credential material is stored in browser storage or tokens.

## Frontend switch-over checklist

1. Approve tickets endpoints, QR payload format, key rotation, and field-level
   privacy rules.
2. Replace `listMyTickets` and `getMyTicket` with the centralized API client.
3. Integrate real server-issued credential rendering/rotation policy and remove
   demo-only payloads and warnings.
4. Connect ticket availability to confirmed checkout/payment issuance and add
   approved delivery/resend flows.
5. Add pagination or filters only after contracts exist; add offline caching
   only with scanner security requirements.
6. Remove mock notices and seed tickets for production review builds.
