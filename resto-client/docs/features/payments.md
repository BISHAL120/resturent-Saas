# Payments

## Purpose

Captures money against an order, supports split/partial payment and admin
refunds, and keeps the order's `paymentStatus` authoritative.

## Actors

| Actor | Capability |
|---|---|
| Waiter | capture cash/card/wallet payments, read the order balance |
| Manager | read the payment list |
| Admin | read payments, refund captured payments (only role that can) |
| Guest | pays through the storefront gateway (later phase) |

## Money model

- All amounts are integer minor units; the order total is authoritative.
- `netPaid = Σ captured payments − Σ captured refunds`.
- `balance = max(0, order.totalMinor − netPaid)`.
- A payment cannot exceed the remaining balance; a refund cannot exceed the
  original payment minus earlier refunds.
- Tips are stored on the payment but never reduce the order balance.

## Order status effect

| net paid | paymentStatus |
|---|---|
| 0 with no refunds | unpaid |
| 0 with a refund | refunded |
| 0 < net < total | partial |
| net ≥ total | paid |

When a **paid** order is also fully served, the order becomes `completed`
(`completedAt`) in the same transaction.

## Idempotency

Capture requires `Idempotency-Key` (≥ 8 chars), scoped per organization, route
and order. Replays return the original payment; a different body with the same
key returns `409 IDEMPOTENCY_CONFLICT`.

## Rules

1. Payments are accepted on `submitted`, `accepted`, `preparing`, `ready` or
   `served` orders; not on cancelled/completed ones.
2. Part payments are allowed; the first moves the order to `partial`.
3. Refunds are Admin-only and must carry a reason.
4. Every capture/refund writes an `AuditLog` row and a `DomainEvent`.
5. Payment and refund rows are immutable; corrections are new refund rows.

## Endpoints

- `POST /api/v1/waiter/orders/[orderId]/payments`
- `GET /api/v1/waiter/orders/[orderId]/payments`
- `GET /api/v1/manager/payments`
- `GET /api/v1/admin/payments`
- `POST /api/v1/admin/payments/[paymentId]/refund`

See [waiter](../api/waiter.md), [manager](../api/manager.md) and
[admin](../api/admin.md).
