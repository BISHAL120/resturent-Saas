# Guest service requests

## Purpose

Captures “call the waiter” requests from guests (water, bill, assistance,
cutlery) and gives the floor a queue with acknowledgement and resolution.

## Actors

| Actor | Capability |
|---|---|
| Guest | create a request from a tracked order |
| Waiter | list the queue, acknowledge, resolve |
| Manager | same queue and transitions (oversight) |
| Kitchen / Admin | no direct endpoints (Admin is a superuser for other panels) |

## Lifecycle

    open ──acknowledge──► acknowledged ──resolve──► resolved
      └──────────────────resolve──────────────────────▲

- Acknowledge requires `open`.
- Resolve accepts `open` or `acknowledged`; resolving twice returns `409`.
- Resolved requests leave the default queue (filter `status=resolved` to see them).

## Rules

1. Every request is tenant- and branch-scoped; guest creation derives the table,
   session and order from the verified tracking token.
2. The queue returns `tableLabel` and `ageSeconds` so staff can triage.
3. Pagination is keyset on `(createdAt, id)`, newest first.
4. Acknowledge/resolve write `AuditLog` + `DomainEvent` transactionally.

## Screens

All three queues are API-backed with the same interaction model (status filters,
age, acknowledge, resolve, 10s polling):

- `/waiter/requests` — `components/waiter/requests-live.tsx`
- `/manager/service-requests` — `components/manager/service/service-live.tsx`
- `/admin/service-requests` — `components/admin/service-requests-live.tsx`

## Endpoints

- `GET /api/v1/waiter/service-requests`
- `POST /api/v1/waiter/service-requests/[requestId]/acknowledge`
- `POST /api/v1/waiter/service-requests/[requestId]/resolve`
- `GET /api/v1/manager/service-requests`
- `POST /api/v1/manager/service-requests/[requestId]/acknowledge`
- `POST /api/v1/manager/service-requests/[requestId]/resolve`
- Guest creation: `POST /api/v1/storefront/orders/[reference]/service-requests`

See [waiter](../api/waiter.md), [manager](../api/manager.md) and
[storefront](../api/storefront.md).