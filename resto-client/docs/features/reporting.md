# Reporting and audit

## Purpose

Admin read models over orders, payments and the audit trail. No writes.

## Reports

| Endpoint | Output |
|---|---|
| `GET /admin/finance/summary` | order count/gross/tax/tips/discount + captured, refunded, net and method mix |
| `GET /admin/reports/sales` | daily buckets: date, orders, gross |
| `GET /admin/reports/menu-performance` | top 20 items by revenue |

## Range rules

- `from`/`to` are ISO date-times; default is the last 24 hours.
- `from` must be before `to`; the range is capped at 366 days.
- Orders exclude `cancelled`; payments only count `captured` rows.

## Timezone handling

Prisma maps `DateTime` to PostgreSQL `timestamp without time zone` holding UTC.
Raw SQL compares against `(${date} AT TIME ZONE 'UTC')`, so reports are correct
regardless of the database session timezone (this was found and fixed during
testing against an Asia/Dhaka session).

## Audit trail

`GET /admin/audit-logs` returns actor, action, entity, request id and time,
filterable by `action`, `entityType`, `actorId` and range, newest first with
keyset pagination.

## Screen

`/admin/reports` (`components/admin/reports-live.tsx`) offers Today / 7 days /
30 days presets, KPI cards (gross, net, orders, average), a payment-mix panel,
daily sales table and the top-ten menu items. Ranges are computed server-side
and encoded into the query string.

## Manager activity

`GET /api/v1/manager/activity` exposes the same audit feed scoped to Manager
(filter by action/entity/range). `/manager/operations/activity-log` renders the
latest 50 rows with an action filter and 15s polling.

## Security

Admin only; every query is scoped by the caller's organization. Reports read
tables owned by other modules through a dedicated read repository — the one
documented exception to module table ownership, extractable as a read model.