# 09 — Tables, Reservations, and Floor Management

## Target

Represent the physical restaurant accurately so table entry, seating, orders, service requests, reservations, and turnover stay synchronized.

## Requirements

- Model stable tables, flexible labels/layout, zones, capacity, and live derived status.
- Use one auditable table session to connect guests, orders, payments, service, and reservations.
- Prevent conflicting seating/reservation operations under concurrency.
- Provide a live, reconnect-safe floor view and authorized table actions.
- Keep physical QR/NFC entry assignments verifiable and revocable.

## Table model

- Branch → floor/zone → table.
- Table fields: stable ID, display label, capacity, combinable group, accessibility attributes, active status, service zone, coordinates/layout metadata.
- Table status is derived from sessions and operational overrides: available, reserved, seating, occupied, bill requested, cleaning, blocked.
- A table label may change without changing its ID or historical records.

## Table session

- Open with branch/table, opened by/source, guest count, primary visitor/customer optional, reservation optional.
- Multiple guest devices and orders can attach to one session.
- Support separate orders, shared tab, and later split/merge policies.
- Closing requires order/payment checks or an authorized override with reason.
- Session history preserves orders, guests, service requests, timings, and responsible staff.

## Floor view

- Visual layout by zone with live status, occupancy time, active order amount, payment state, service alerts, reservation timing, and assigned staff.
- Fast actions: seat, open session, move table, combine/uncombine, assign server, request cleaning, close session.
- Conflicts and potentially destructive moves require preview/confirmation.
- Real-time updates reconcile after reconnect.

## Reservation requirements

- Public availability search by branch, date/time, party size, accessibility/preferences.
- Capture name, verified contact, party size, time, duration policy, notes, source, deposit status, consent.
- Status: inquiry/pending → confirmed → arrived/seated → completed; or cancelled/no-show.
- Capacity engine respects hours, turn duration, table combinations, buffers, blocks, and existing bookings.
- Staff can create/edit/waitlist/confirm/cancel/seat with communication history.
- Confirmation/reminder/cancellation links are signed and expire appropriately.

## Entry-point integration

- Each table may have one or more QR/NFC entry points.
- Activation workflow verifies printed/tag label and actual table assignment.
- Moving a physical tag requires remapping/rotation, not editing client URLs.
- Admin can scan a code in test mode without creating production analytics/orders.

## Routes/screens

- Guest: `/reserve`, `/reserve/confirmation/[token]`.
- Admin: `/admin/floor`, `/admin/tables`, `/admin/tables/[id]`, `/admin/reservations`, `/admin/waitlist`.

## Implementation plan

1. Implement branch/zone/table records, entry assignments, and session invariants.
2. Build list-based floor operations, then the visual floor layout.
3. Connect orders, payments, service requests, assignments, and close checks.
4. Add reservation/waitlist capacity and signed guest-management links.
5. Test concurrent seating, moves/combines, overbooking, unpaid close, and reconnect recovery.

## Acceptance criteria

- Every table order belongs to a valid branch/table session.
- Two staff actions cannot create conflicting active sessions for one non-shareable table.
- Moving a session preserves its order/payment/audit history and updates guest/staff views.
- Reservation capacity cannot be oversold through concurrent public submissions.
- Closing a table with unpaid balance requires an authorized documented override.
- Floor status reconstructs correctly from durable session/order/reservation data after reconnect.
