# Admin overview

## Purpose

The admin landing page ("/admin") is a live service, sales and stock summary.

## Data

| KPI | Source |
|---|---|
| Gross / orders / average (7 days) | `GET /admin/finance/summary` |
| Open orders pipeline | `GET /admin/orders` filtered to active statuses |
| Guest calls | `GET /admin/service-requests?status=open` |
| Low stock | `GET /admin/inventory/ingredients` (client-side low flag) |
| Recent orders | first six from the order list |

## Rules

1. The page is server-gated by `requireRole(Admin)`; the tenant name is passed
   from the server context.
2. Active statuses are `submitted, accepted, preparing, ready, served`; cancelled
   and completed are excluded from the pipeline.
3. Each card links to the screen that can act on it.
4. Partial failures (one query failing) show a single non-blocking message; the
   rest of the page still renders.

## Screen

`components/admin/overview-live.tsx`.
