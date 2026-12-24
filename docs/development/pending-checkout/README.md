# Pending Checkout, Inventory Hold, and Payment Status Backend Contracts

**Status:** No checkout order, inventory hold, payment initiation, payment status,
retry, or provider callback backend contract exists on `main`.\
**Frontend status:** `#224` uses labeled in-memory mock checkout state in
`client/src/features/checkout/mockCheckout.js`.

The backend exposes only `/`, `/health`, and `/ready`. The approved class model
does establish the entities and statuses this frontend must preserve:

- `OrderStatus`: `pending`, `paid`, `expired`, `failed`, `refunded`,
  `partially_refunded`.
- `PaymentStatus`: `initiated`, `pending`, `succeeded`, `failed`, `timed_out`,
  `reversed`.
- `Order` has `buyerUserId` optional (guest checkout), totals, expiry, and an
  `idempotencyKey`.
- `OrderItem` snapshots `tierId`, `quantity`, `unitPriceMinor`, and
  `unitFeeMinor`.
- `Payment` is one attempt and stores `checkoutRequestId`, optional provider
  receipt, status, and failure reason. Multiple payment attempts may exist for
  one order.
- Confirmed payment updates Order and triggers TicketIssuer; tickets are not
  created with the order.
- InventoryService holds/releases/commits stock; CheckoutService creates the
  order and starts payment.

Exact endpoints, request fields, response schemas, fee rules, and provider
callback behavior are not present in OpenAPI.

## Proposed frontend-facing contracts to approve and implement

The paths below are proposals only and do not exist on the backend:

- `GET /public/events/{event_id}/checkout` — published event plus checkoutable
  ticket categories.
- `POST /orders` or `POST /public/events/{event_id}/orders` — create a pending
  order for selected quantities with an `Idempotency-Key`.
- `GET /orders/{order_id}/payments/{payment_id}` — read provider-confirmed
  payment status.
- `POST /orders/{order_id}/payment-attempts` — start a new attempt only after a
  failed or timed-out attempt.

The mock's proposed request payload is:

```json
{
  "eventId": "evt-example",
  "idempotencyKey": "opaque-client-request-key",
  "items": [{ "tierId": "tier-example", "quantity": 2 }]
}
```

The mock returns an `order` and latest `payment` view containing only:

- Order reference, event reference/title, status, currency, item snapshots,
  total, and creation time.
- Payment reference, order reference, status, failure reason when failed or
  timed out, and created/updated timestamps.

The mock strips `idempotencyKey`, internal organization IDs, buyer IDs,
`checkoutRequestId`, provider receipts, and provider secrets. A real contract
must explicitly decide whether an opaque `checkoutRequestId` must be returned
for provider handoff.

Open backend decisions:

- Endpoint paths, status codes, and response envelopes.
- How unauthenticated guest checkout collects required contact details. The
  mock deliberately collects no name, email, or phone number because no
  approved guest-contact schema exists.
- Fee calculation and display (`unitFeeMinor` is zero in the mock; no fee rule
  is invented).
- Whether sale-window start/end enforcement belongs only on the backend. The
  mock catalog response includes sale windows but does not invent clock-based
  sale checks.
- Transactional inventory holds, hold expiry, automatic releasing after timeout
  or failure, and cleanup of abandoned pending orders. The mock reserves
  quantities for pending and paid mock orders until reset, without expiry.
- Whether a failed payment keeps the order pending for a retry or marks the
  order failed, and how long retry is allowed.
- Whether retries create a new payment attempt on the same order (model supports
  this; mock implements this) or a new order.
- Provider redirect/STK-push handoff, polling policy, webhook processing, and
  safe provider receipt display. Only M-Pesa is confirmed; no provider client
  behavior is fabricated here.
- Whether payment status endpoints need authentication, signed capability links,
  or rate limits. The mock scopes lookup to `orderId` + `paymentId` but is not a
  security boundary.
- Ticket issuance and delivery after confirmed payment remain separate pending
  features.

## Payment confirmation invariant

The checkout UI never sets a payment to `succeeded`, never infers success from
a button click, request completion, or elapsed time, and always renders the
status returned by the service layer.

- Order creation shows `pending` payment status and an "Awaiting confirmation"
  notice.
- The user can explicitly request the latest status. In the mock this remains
  pending because no real provider callback exists.
- Failed/timed-out attempts show the recorded failure reason and allow a new
  attempt on the same pending order. A new attempt returns to pending, not
  successful.
- Succeeded/reversed UI states render only if the payment service returns those
  statuses. No UI control can trigger them.
- `simulateMockProviderResult` is exported solely for development/tests to
  stand in for a provider callback. The page never imports or exposes it.
- Ticket issuance is not connected; "Payment confirmed" states this explicitly
  and does not fabricate a ticket.

## Current frontend behavior

- `/events/:eventId/checkout` is public and loads only published events with
  ticket categories from the shared mock tier store.
- Ticket selection shows category price, remaining capacity after mock
  reservations, purchase quantity field, server-style field errors, line total,
  and total quantity.
- Loading, unpublished/not-found, no-ticket-category, empty selection,
  unavailable quantity, sold-out, validation, submission error, pending,
  failed, timed-out, retry, confirmed, and reversed states are represented.
- Checkout state is in-memory and lost on reload. No payment credentials, card
  data, secret keys, or real provider details are handled.
- Public event detail links to the mock checkout and discloses that payment
  confirmation requires approved backend endpoints/callbacks.

## Frontend switch-over checklist

1. Approve guest-contact fields, endpoints, order/payment response schemas,
   inventory hold semantics, retry rules, and fee calculation.
2. Replace mock catalog, order creation, status lookup, and retry calls with the
   centralized API client.
3. Handle provider handoff/redirect or polling only as approved by the backend
   contract.
4. Map backend validation/payment errors to existing form and status feedback.
5. Connect confirmed payments to ticket retrieval only after ticket issuance
   endpoints exist.
6. Remove mock notices, test-only provider simulator usage, and seed state for
   production review builds.
