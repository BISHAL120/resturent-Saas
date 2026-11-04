# Floor and tables

## Purpose

Owns the physical floor: branches, tables and table sessions. Orders attach to
a session, so seating must be reliable under concurrent taps.

## Actors

| Actor | Capability |
|---|---|
| Admin | create/update/delete tables, edit branch settings |
| Manager | read the floor, clear a table, transfer a session |
| Waiter | read the floor, seat guests, clear a table |
| Kitchen | no access |

Endpoints: [admin](../api/admin.md), [manager](../api/manager.md),
[waiter](../api/waiter.md).

## Invariants

1. **One open session per table.** Enforced by a Serializable transaction that
   reads the table, checks for an open session, then creates one.
2. A table can be seated only when its status is `free` and it has no open
   session.
3. Clearing closes the session and sets the table to `free`.
4. Transfer moves the session to a **free** target table and frees the source; a
   source without a session and a target with one are both rejected.
5. A table with an open session cannot be deleted or have its branch changed.
6. Branches own tax/service rates; they are integer basis points.
7. Every state change writes an AuditLog row and a DomainEvent inside the same
   transaction.

## Flow: seat

    POST /api/v1/waiter/tables/:id/seat  { guestCount }
      -> tenant + Waiter (or Admin)
      -> Serializable transaction
           -> table exists in this tenant?
           -> status free and no open session?
           -> create TableSession(open) + Table(status=occupied)
           -> AuditLog + DomainEvent(table.seated)
      -> 201 table with session | 404 | 409

## Data

`Branch`, `Table`, `TableSession`; orders will reference `tableSessionId` in the
orders module.

## Screens

`/waiter` (`components/waiter/floor-live.tsx`) shows the waiter's live floor and
links each table to the workspace screen.

`/manager/floor` (`components/manager/floor/floor-live.tsx`) reads
`GET /api/v1/manager/floor` every 10s: occupancy summary, per-table cards with
session guest count and age, and a confirmed `Clear table` action. Loading,
error and empty states are handled; the waiter floor and table workspace still
need the same treatment in P5.

### Admin tables

`/admin/tables` (`components/admin/tables-live.tsx`) replaces the placeholder:
cards per table with status and session indicator, add/edit dialogs (label,
zone, seats) and delete with confirmation (the API rejects deleting a table
with an open session).

### Service controls

`/manager/operations` reads and updates the default branch's
`GET/PATCH /api/v1/manager/operations`: accepting-orders switch, ETA override
(0–240 minutes), and a service notice with an optional end time. Updates are
audited as `branch.updated`.

## Notes

- Status values: `free`, `occupied`, `reserved`, `cleaning`.
- `reserved` and `cleaning` are set by future workflows; only `free` can be seated.
- The floor read returns tables ordered by position then label, with the open
  session (if any) attached.