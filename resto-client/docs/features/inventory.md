# Inventory

## Purpose

Ingredients, the stock ledger and menu recipes. Stock is deducted when an order
is accepted and returned when it is cancelled.

## Actors

Admin only (manager inventory oversight is a future capability).

## Data

- **Ingredient**: name, SKU (unique per workspace), unit, category, reorder level,
  quantity, cost per unit.
- **StockMovement**: signed delta, type (`receipt`, `usage`, `waste`,
  `adjustment`, `returned`), optional reason/order.
- **RecipeLine**: menu item → ingredient with a quantity.

## Rules

1. Every query is tenant-scoped.
2. Manual movements apply the signed delta and write a ledger row in one
   transaction; a zero delta is rejected.
3. Low stock = `quantity <= reorderLevel`.
4. Stock may go negative — service is not blocked by inventory; the low-stock
   list surfaces it.
5. Recipes are replaced atomically; duplicate ingredients and foreign ids are
   rejected.
6. **Accepting an order** deducts `recipe.quantity × orderItem.quantity` per
   ingredient and writes `usage` movements carrying the order id (also the
   idempotency marker).
7. **Cancelling an accepted order** writes `returned` movements and restores the
   quantity; a second cancel cannot double-restore.
8. Every inventory mutation writes an audit row.

## Screen

`/admin/inventory` (`components/admin/inventory-live.tsx`) has three tabs:
ingredients (stock, low-stock filter, manual movement dialog), recipes (pick a
menu item, edit ingredient quantities and save atomically) and movements
(type-filtered ledger). Recipe stock deductions appear as `usage` rows with the
order id.

## Endpoints

`GET`/`POST /admin/inventory/ingredients`,
`PATCH /admin/inventory/ingredients/[id]`,
`POST /admin/inventory/ingredients/[id]/movements`,
`GET /admin/inventory/movements`,
`GET /admin/inventory/low-stock`,
`GET`/`PUT /admin/menu/items/[itemId]/recipe`.

See [admin API](../api/admin.md).