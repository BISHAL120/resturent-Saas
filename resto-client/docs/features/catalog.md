# Catalog (menu)

## Purpose

Owns menu categories, items, pricing and availability for one workspace. The
catalog is the source of truth the order module re-prices from.

## Actors and endpoints

| Actor | Capability |
|---|---|
| Admin | full CRUD on categories and items, availability |
| Manager | read availability, toggle items during service |
| Waiter | read the order-taking menu (available items only) |
| Guest | served through the storefront gateway (later phase) |

See [admin](../api/admin.md), [manager](../api/manager.md) and
[waiter](../api/waiter.md) API pages.

## Rules

1. Every query is scoped by `organizationId`.
2. Category slugs are derived from the name and unique per workspace.
3. A category that still has items cannot be deleted (STATE_CONFLICT); items are
   never silently cascade-deleted from the UI path.
4. Prices are integer minor units; negative or fractional prices are rejected by
   the contract.
5. Availability: `available = false` hides an item immediately.
   `soldOutUntil` marks when it becomes available again; the waiter menu hides
   the item until that time passes.
6. Setting `available = true` clears `soldOutUntil`.
7. Every mutation writes an AuditLog row in the same transaction; item updates
   increment `version`.

## Data

`MenuCategory`, `MenuItem` (and `RecipeLine` in the inventory phase).

## Availability semantics

    available=false                      -> hidden
    available=true, soldOutUntil=null    -> visible
    available=true, soldOutUntil=future  -> hidden until that time
    available=true, soldOutUntil=past    -> visible

## Screen

`/admin/menu` (`components/admin/menu-live.tsx`) manages categories and items:
create a category, add/edit dishes (name, price, station, category), toggle
availability, and delete items or empty categories with confirmation. Prices are
entered as decimals and converted to integer minor units.

## Integration notes

The storefront and the order service must read prices from this module, never
from the client. `MenuItem.version` is available for optimistic concurrency when
the admin editor ships.