# Pending Organizer Order and Attendee Overview Backend Contracts

**Status:** No organizer order, attendee, or ticket overview endpoint is
implemented on `main`.\
**Frontend status:** `#222` uses labeled in-memory seed data in
`client/src/features/orders/mockOrders.js`.

The backend exposes only `/`, `/health`, and `/ready`, so there is no approved
route, response schema, pagination contract, or filter contract for this
overview. Unlike a reporting feature, this issue asks for organization-scoped
order and attendee visibility. Unsupported capabilities must be documented
rather than presented as backend behavior.

The approved class model defines:

- `OrderStatus`: `pending`, `paid`, `expired`, `failed`, `refunded`,
  `partially_refunded`.
- `TicketStatus`: `issued`, `scanned`, `void`, `refunded`.
- `OrderItem`: `tierId`, `quantity`, `unitPriceMinor`, `unitFeeMinor`.
- `Order.buyerUserId` is optional because guest checkout is allowed.
- Tickets are generated only after successful payment verification.

## Proposed read contract to implement and approve

Proposed endpoint:

`GET /organizations/{organization_id}/orders-overview`

The response shape used by the mock is:

```json
{
  "orders": [
    {
      "orderId": "ord-example",
      "eventId": "evt-example",
      "eventTitle": "Example event",
      "buyerType": "registered",
      "status": "paid",
      "currency": "KES",
      "items": [
        {
          "tierId": "tier-example",
          "tierName": "General Admission",
          "quantity": 2,
          "unitPriceMinor": 200000,
          "unitFeeMinor": 0
        }
      ],
      "totalMinor": 400000,
      "createdAt": "2026-12-21T09:15:00.000Z"
    }
  ],
  "tickets": [
    {
      "ticketId": "tkt-example",
      "orderId": "ord-example",
      "eventId": "evt-example",
      "eventTitle": "Example event",
      "tierId": "tier-example",
      "tierName": "General Admission",
      "buyerType": "registered",
      "status": "issued"
    }
  ]
}
```

This path and envelope are proposals only. The frontend does not optimistically
mutate orders, tickets, or their statuses. The backend remains authoritative
for organization membership, payment confirmation, ticket issuance, refunds,
and check-in state.

Open backend decisions:

- Whether orders and tickets are separate endpoints with independent
  pagination/filter contracts or one combined event overview.
- Whether orders are scoped to one event, one organization, or both. The mock
  shows all orders for events returned by the active organization.
- The response's currency/total field names (the mock uses `totalMinor` and a
  `currency` string because no exact order-total property names were approved).
- Whether current event title and category name are joined into historical
  order records or omitted from immutable order snapshots.
- Whether order and ticket references exposed to organizers are opaque public
  identifiers. The mock's `ord-*` and `tkt-*` values are demo labels, not
  payment, ticket, or entry credentials.
- How organizer access is limited for refund-specific details, buyer contact
  data, and attendee identity.
- Whether status filtering, event filtering, searching, sorting, and pagination
  are supported. No such query contract exists yet, so the frontend deliberately
  renders the organization-scoped response without simulated filters or
  pagination controls.
- Exact fee treatment, order total definition, and whether refunded amounts
  reduce totals. The mock uses unit price plus unit fee times quantity and
  includes no payment or refund amount breakdown.

## Privacy boundary

The organizer overview intentionally shows only:

- Order reference, event, status, currency, line items, total, and creation time.
- Buyer type (`Registered buyer` or `Guest checkout`) without user IDs, names,
  email addresses, or phone numbers.
- Ticket reference, related event/category/order, holder type, and ticket
  status.

It does not expose or fabricate:

- Attendee contact details or profile records.
- Payment provider receipts, payment attempt failure reasons, or idempotency
  keys.
- Ticket `serial`, `codeHash`, `signature`, signing keys, QR payloads, or entry
  credentials.
- Refund reviewer/admin data or internal organization identifiers.

The mock service strips internal organization, buyer user, and idempotency
fields before returning view models. Production authorization remains on
FastAPI and must independently enforce organization scope and field-level
selection.

## Current frontend behavior

- Owner and Manager workspaces expose `Orders & attendees` navigation at
  `/app/orders`. Unrelated or revoked memberships are rejected by the mock
  service and shown in an error state.
- The page shows summary counts for total orders, paid orders, issued tickets,
  checked-in tickets, and refunded tickets derived from the returned records.
- Orders list latest first with read-only status, buyer type, event link, line
  items, and total. Pending, failed, and expired orders are visible and do not
  imply ticket issuance.
- Attendee tickets list only issued/refunded ticket references with minimal
  status fields. The page notes that entry credentials and contact details are
  not shown.
- Loading, empty organization, empty-tickets, error/retry, and privacy states
  are included. All mock records clear on reload.

## Frontend switch-over checklist

1. Approve endpoint path, response schema, pagination/filter contracts, event
   scoping, and status/total semantics.
2. Replace `getOrganizationOrdersOverview` with the centralized API client and
   map backend pagination/filter query parameters only after contracts exist.
3. Add server-driven empty, loading, error, and page/result-count UI when
   pagination or filters are approved.
4. Verify backend field-level privacy filtering, organization authorization,
   revoked membership behavior, and guest-order handling.
5. Remove mock notices and seed data for production review builds.
