# Orders

## Purpose

Owns the order lifecycle: creation from an open table session, server-side
pricing, item status, acceptance, service and cancellation.

## Actors

| Actor | Capability |
|---|---|
| Waiter | create an order, add items, serve ready items, read orders |
| Manager | list/read all orders, accept, cancel |
| Admin | list/read all orders, cancel |
| Kitchen | read tickets and transition items (derived view) |

## Pricing

Prices come from the catalog at submission time and are **never** taken from the
client:

    lineSubtotal = menuItem.price * quantity        (integer minor units)
    lineTax      = round(lineSubtotal * branch.taxRateBps / 10000)
    subtotal     = Σ lineSubtotal
    tax          = Σ lineTax
    service      = round(subtotal * branch.serviceChargeBps / 10000)
    total        = subtotal + tax + service + tip - discount

Unavailable items and sold-out windows are rejected with `409 STATE_CONFLICT`.

## Lifecycle

    submitted ──accept──► accepted ──start item──► preparing
        │                    │                        │
        │                    └──────────cancel────────┘
        │                                             ▼
        └──cancel──► cancelled            ready ──serve──► served

The order status is derived from its items after every item transition
(`syncOrderStatusInTx`): all ready/served → `ready`; all served → `served`.
Payment completion (a later module) moves `served` → `completed`.

## Idempotency

`POST /api/v1/waiter/orders` requires `Idempotency-Key` (≥ 8 chars).
The key, route and a SHA-256 of the body are stored with the response in the same
transaction. Replays return the original body; reusing a key with a different
body returns `409 IDEMPOTENCY_CONFLICT`.

## Rules

1. An order attaches to an **open** `TableSession`; its branch comes from the table.
2. Orders are `dine_in` in this phase; takeaway/delivery arrive with the storefront.
3. Items can be added only while the order is `submitted`, `accepted` or `preparing`.
4. Only a `ready` item can be served; serving the last item marks the order served.
5. Cancelling is allowed until `ready`; it closes uncancelled items and records the reason.
6. Every transition writes `AuditLog` + `DomainEvent` in the same transaction.
7. List endpoints use keyset pagination (`limit`, `cursor`).

## Screens

`/manager/orders` (`components/manager/orders/orders-live.tsx`) is API-backed:
status filters, live age, `Accept` for submitted orders and a reason dialog for
cancellation, polling every 10s. `/manager/orders/[orderId]` shows items,
totals and the same accept/cancel actions.

### Waiter table workspace

`/waiter` lists the live floor; `/waiter/table/[tableId]` is the working screen:

- Seat guests when the table is free (opens a session).
- Browse the available menu by category, build a cart, and **send an order**
  with a client-generated idempotency key.
- See the session's orders, serve `ready` items, and take payment for the
  remaining balance (cash/card/wallet).
- Clear the table with confirmation (payment is not implied by clearing).

All reads poll every 10–15s; mutations invalidate the affected queries.

### Admin screens

`/admin/orders` lists every order with status filters, payment state, totals and
age, linking to `/admin/orders/[orderId]` for items, totals and audited
cancellation (reason dialog, shared with the manager panel). Both poll every 10s.

## Endpoints

See [waiter](../api/waiter.md), [manager](../api/manager.md),
[admin](../api/admin.md) and [kitchen](../api/kitchen.md).