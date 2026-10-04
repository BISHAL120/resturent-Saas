# 06 — Orders, Kitchen, and Table Service

## Target

Give guests confidence and staff a reliable real-time workflow from submitted order through preparation, service, payment, and closure.

## Requirements

- Maintain an auditable, server-enforced order lifecycle separate from payment state.
- Present one consistent order to guest, staff, kitchen, table, finance, and analytics modules.
- Route production items to relevant kitchen stations and preserve cancellation/recall visibility.
- Recover missed real-time events from durable state.
- Track configurable table-service requests and response time.

## Order lifecycle

Recommended high-level states:

```text
draft → submitted → accepted → preparing → ready → served/completed
                    ↘ rejected
submitted/accepted/preparing → cancelled (permission and policy controlled)
```

Payment status is separate: `unpaid`, `pending`, `authorized`, `paid`, `partially_refunded`, `refunded`, `failed`.

Every transition records actor, source, timestamp, reason, previous/new state, and correlation/idempotency data.

## Guest order experience

- Confirmation with readable public reference, table, item summary, total, payment state, and estimated timing.
- Live status timeline with last updated and reconnecting state.
- Add more items as a linked order or same table tab according to policy.
- Request water, bill, cutlery, assistance, or configurable service actions.
- Cancel/request change only within policy; never imply success before staff/server confirmation.
- Retrieve current order using signed session/account—not guessable numeric IDs.

## Staff order management

- New-order alert with branch, mode, table, elapsed time, payment, notes, allergen flags, and items.
- Accept/reject with capacity or availability reason.
- Search/filter by status, mode, table, payment, channel, time, customer, and reference.
- Authorized edit, comp, void, cancellation, refund, reprint, and resend with reason/audit.
- Exception queue for payment mismatch, overdue, rejected, cancelled, failed integration, or unacknowledged service request.

## Kitchen display system

- Station routing based on item/category (grill, bar, dessert, etc.).
- Ticket grouping by order/table while allowing item/station completion.
- New, in progress, ready, recalled, cancelled, and delayed visual states.
- Elapsed timers and configurable warning thresholds.
- Item quantity, modifiers, removed ingredients, notes, allergens, course, and priority.
- Bump/undo with audit and short safe undo window.
- Offline/reconnect state; do not silently lose a ticket.

## Service requests

- Configurable request types, hours, cooldowns, and destinations.
- Status: new → acknowledged → in progress → completed/cancelled.
- Assign to role/employee/zone, escalate when overdue, capture response/resolution time.
- Rate-limit abuse while preserving emergency/help access.

## Real-time architecture expectations

- Durable database state is authoritative; sockets/events accelerate display but are not the source of truth.
- Clients reconnect with cursor/version and reconcile missed changes.
- Outbox/event delivery prevents an accepted transaction from disappearing between database and notification systems.
- Concurrent state changes use optimistic versioning or transactional checks.

## Routes/screens

- Guest: `/order/[secure-reference]`, `/service`.
- Admin: `/admin/orders`, `/admin/orders/[id]`, `/admin/service-requests`.
- Kitchen: `/kitchen`, `/kitchen/stations/[station-id]`.

## Implementation plan

1. Define order/item/payment transition matrices, permissions, reasons, and event contracts.
2. Build durable order creation and staff queue with polling/reconciliation fallback.
3. Add station routing and kitchen display timers/actions.
4. Add guest status, service requests, and reconnect cursors.
5. Add authorized exceptions/refunds and simulate concurrency, cancellation, and degraded real-time service.

## Acceptance criteria

- A submitted order appears once in authorized staff and kitchen views with correct table/items.
- Invalid state transitions are rejected server-side.
- Reconnect restores missed order and service-request changes.
- Cancelling an item reaches all relevant stations and cannot be mistaken for an active item.
- Guest status never exposes internal notes, employee data, or another table’s order.
- Every manual price/order/payment-impacting change has actor, reason, and audit record.
