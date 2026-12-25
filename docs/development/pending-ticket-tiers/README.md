# Pending Ticket Category, Pricing, and Availability Backend Contracts

**Status:** Backend ticket-tier and inventory APIs are not implemented on
`main`.\
**Frontend status:** `#220` uses a clearly labeled in-memory mock ticket-tier
service in `client/src/features/events/mockTicketTiers.js`.

No FastAPI router, schema, model, or OpenAPI contract exposes ticket categories,
prices, capacity, held inventory, or sold inventory yet. Issue `#220` requires
unsupported capabilities to be documented as dependencies rather than simulated
as production behavior. This mock exists only to exercise the frontend
organizer workflow while waiting for the backend contract; it must be replaced
before production use.

The approved class model defines `TicketTier` with a price in integer minor
units, currency, total/held/sold quantities, and a sale window. It separates
ticket-tier inventory operations from `InventoryService`, and design decision
D-04 requires money to be stored as integer minor units. No exact API schema or
currency policy is present on `main`.

## Proposed endpoint contract to implement and approve

These paths, methods, field names, and rules are proposals only. They do not
exist on the backend and require review before implementation.

### `GET /organizations/{organization_id}/events/{event_id}/ticket-tiers`

Returns ticket categories for an event in the active organization, ordered by
price ascending.

Proposed response:

```json
{
  "ticket_tiers": [
    {
      "tier_id": "uuid",
      "event_id": "uuid",
      "name": "Early Bird",
      "price_minor": 150000,
      "currency": "KES",
      "total_quantity": 150,
      "held_quantity": 12,
      "sold_quantity": 80,
      "sale_starts_at": "2026-12-01T08:00:00Z",
      "sale_ends_at": "2027-03-15T20:59:00Z",
      "created_at": "2026-12-01T09:00:00Z",
      "updated_at": "2026-12-18T14:30:00Z"
    }
  ]
}
```

### `POST /organizations/{organization_id}/events/{event_id}/ticket-tiers`

Proposed request payload:

```json
{
  "name": "Backstage Pass",
  "price_minor": 320050,
  "total_quantity": 75,
  "sale_starts_at": "2027-01-10T09:00:00Z",
  "sale_ends_at": "2027-03-18T18:00:00Z"
}
```

The backend must assign `tier_id`, `event_id`, timestamps, `currency`, and the
initial held/sold quantities. New categories in the mock start with zero held
and zero sold tickets.

### `PATCH /organizations/{organization_id}/events/{event_id}/ticket-tiers/{tier_id}`

Proposed update payload has the same five editable fields as creation. As with
the event update endpoint, the HTTP method and replacement behavior still need
to match the future backend convention.

Open decisions requiring approval:

- Currency source and supported currencies. The mock uses a fixed `KES`
  assumption with two minor-unit decimal places; this is not an approved
  backend policy. The request does not send a currency.
- Whether organizers can edit categories when the parent event is `PUBLISHED`,
  and which parent event statuses block category changes.
- Whether sale windows must also fall inside the event start/end window (not
  invented or enforced here).
- Whether zero price, zero capacity, or duplicate category names are allowed.
  The mock permits zero price/capacity and duplicate names because no approved
  rule excludes them.
- How `held_quantity` and `sold_quantity` are updated by `InventoryService` and
  checkout flows. Those flows are out of scope here and are not simulated by
  the organizer UI.
- Whether a delete/archive operation exists. The class model notes tiers carry
  financial history through order items and does not specify cascade deletion;
  no delete action is implemented.
- Pagination and filtering for events with many categories.

## Proposed validation and inventory behavior

The mock mirrors these proposed rules pending the real OpenAPI schema:

- `name`: required, trimmed, 100 characters maximum.
- `price_minor`: required non-negative safe integer in minor units.
- `total_quantity`: required non-negative safe integer.
- `sale_starts_at` and `sale_ends_at`: required valid date-times, with the end
  after the start.
- On update, `total_quantity` cannot fall below `held_quantity + sold_quantity`;
  the mock returns `409 tier_capacity_conflict` with a `totalQuantity` field
  error and leaves the category unchanged. This reflects the approved
  overselling constraint for organizer capacity changes; transaction-safe
  holds and releases remain backend/InventoryService responsibilities.
- Available quantity is derived for display as
  `max(0, total_quantity - held_quantity - sold_quantity)`. It is not writable
  by the organizer.
- Field validation failures return `422 validation_error` with field errors.
  The frontend maps mock server field names such as `priceMinor` and
  `totalQuantity` back to form fields, focuses the first invalid field, and
  preserves user input.
- Missing event/tier returns `404`; revoked/inactive organization access returns
  `403`; cancelled or completed parent events return `409 event_not_editable`.

## Current mock behavior

- Organizer events detail pages link to `/app/events/:eventId/ticket-tiers`,
  guarded by the organizer workspace route.
- The ticket category page loads the scoped event, lists categories with price,
  sale window, total, held, sold, and derived available capacity, and supports
  inline creation and editing when the parent event is `DRAFT` or `PUBLISHED`.
- Cancelled and completed events show categories read-only with no add/edit
  actions. The mock service also rejects mutations with `409`.
- Seed data for `evt-nairobi-sound-night` includes a low-availability Early
  Bird tier, a Standard tier, and a sold-out VIP tier. `evt-rooftop-sessions`
  includes General Admission and a sold-out Table for Four tier.
- The mock assumes `KES` and converts form major-unit prices to integer minor
  units without floating-point arithmetic. This currency behavior requires
  backend confirmation.
- All category changes stay in memory and clear on reload. No promo-code rules,
  checkout holds, payments, ticket issuance, or attendee availability logic are
  implemented here.

## Frontend switch-over checklist

1. Approve and implement the backend ticket-tier endpoints, payload schema,
   currency handling, editability rules, and error schema.
2. Replace `mockTicketTiers.js` calls with the centralized API client and the
   approved organization/event scoping convention.
3. Replace the mock field-error mapping and mock notices with real API error
   handling and remove seed data from production review builds.
4. Confirm how `InventoryService` updates held/sold values and whether organizer
   updates can race with checkout holds; rely on backend transaction control.
5. Add integration tests for server validation, capacity conflicts, revoked
   access, read-only statuses, and list/detail consistency after mutations.
