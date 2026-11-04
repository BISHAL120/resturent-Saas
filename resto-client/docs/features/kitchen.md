# Kitchen display

## Purpose

A projection of open order items grouped by station. Kitchen owns no tables.

## Rules

1. Only items on `accepted`, `preparing` or `ready` orders appear on tickets.
2. `start` requires a `pending` item on an accepted/preparing order; it sets
   `startedAt` and moves the order to `preparing`.
3. `ready` requires a `preparing` item; when every item is ready/served the order
   becomes `ready`.
4. Tickets are ordered oldest first; the UI renders `ageSeconds` for urgency.
5. Kitchen role only (Admin is a superuser).

## Flow

    accepted order
      -> GET /api/v1/kitchen/tickets      (pending + preparing, by station)
      -> POST /api/v1/kitchen/items/:id/start
      -> POST /api/v1/kitchen/items/:id/ready
      -> waiter serves the item

## Screen

`/kitchen` renders `components/kitchen/kitchen-board.tsx`:

- Polls `GET /api/v1/kitchen/tickets` every 5s via TanStack Query.
- Groups station items into per-order tickets, oldest first, with a live
  `mm:ss` age (turns red past 10 minutes).
- `Start` and `Ready` call the item endpoints and invalidate the queue; buttons
  are disabled while their request is in flight.
- Empty, loading and error states; an `aria-live` region announces the open item
  count for screen readers.
- The kitchen layout still enforces session + Kitchen role (Admin as superuser).

### Admin monitor

`/admin/kds` (`components/admin/kds-live.tsx`) is a read-only station board over
`GET /api/v1/admin/kds/tickets`: per-order tickets, item status badges and live
ages. No transitions are exposed to the admin monitor.

## Notes

Station names come from the menu item snapshot at order time, so renaming a
station later does not rewrite history.