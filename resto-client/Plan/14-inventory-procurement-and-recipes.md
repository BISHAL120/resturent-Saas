# 14 — Inventory, Procurement, and Recipes

## Target

Connect menu sales to ingredient usage, purchasing, waste, availability, and item-level cost so the restaurant can reduce stockouts and understand margin.

## Requirements

- Reconstruct stock from append-only, unit-safe movements at each branch/location.
- Version recipes and costs so current edits do not rewrite historical margin.
- Make order-driven consumption idempotent and operationally reversible through explicit movements.
- Cover receiving, counts, adjustments, waste, transfers, and supplier purchasing with audit.
- Feed menu availability carefully while supporting reasoned temporary overrides.

## Inventory model

- Ingredient/stock item with SKU, category, base unit, purchase units and conversions, storage location, shelf-life, reorder settings, active status.
- Branch/location-specific on-hand, reserved, available, and expected quantities.
- Append-only stock movements: opening, receive, consume, waste, transfer, count adjustment, return, production, reversal.
- Lot/batch and expiry tracking are optional by ingredient risk/category.
- Every movement has quantity/unit, normalized base quantity, unit cost/cost layer, actor/source, reason, timestamp, reference.

## Recipe and costing

- Menu item/variant/modifier can link to a versioned recipe.
- Recipe contains ingredient quantity, unit, yield, prep loss, sub-recipe, effective period.
- Order completion or configured production point creates idempotent consumption movements.
- Voids/refunds do not automatically restore consumed food unless an explicit recovery/waste action occurs.
- Historical item cost uses a snapshot/effective costing method; current recipe edits do not rewrite history.
- Cost and margin views identify missing ingredients/costs.

## Procurement

- Supplier profile, contacts, lead time, terms, catalog items, last/contract price, branch scope.
- Purchase request → approval → purchase order → partial/full receiving → invoice matching/close.
- Receiving captures actual quantity, unit, cost, lot/expiry, variance, attachment, receiver.
- Returns/credits link to receipt/supplier.
- Reorder suggestions consider par level, available stock, expected receipts, forecast, lead time, pack size; staff approves before ordering.

## Counts, waste, and transfers

- Full/cycle count with frozen or controlled snapshot, expected vs counted, variance, approval threshold.
- Waste reason, quantity, cost, responsible area, optional photo/note.
- Inter-location transfer has send and receive steps; in-transit stock is visible.
- Negative stock policy is configurable but always surfaced.

## Availability integration

- Calculate theoretical portions from constrained ingredients and recipe yield.
- Low/zero stock may warn or disable menu items according to branch policy.
- Manual availability override requires reason/expiry and displays source of final decision.
- Avoid flapping availability from minor count noise via thresholds/hysteresis.

## Routes/screens

- `/admin/inventory`
- `/admin/inventory/items/[id]`
- `/admin/inventory/counts`
- `/admin/inventory/waste`
- `/admin/inventory/transfers`
- `/admin/recipes`
- `/admin/suppliers`
- `/admin/purchasing/orders`
- `/admin/purchasing/receiving`

## Implementation plan

1. Define units/conversions, stock items/locations, movement ledger, and opening balances.
2. Add recipe/sub-recipe versioning and item cost snapshots.
3. Connect completed order events to idempotent theoretical consumption.
4. Add receiving, counts, waste, transfer, supplier, and purchasing workflows.
5. Add reorder/availability recommendations and reconcile theoretical versus actual usage.

## Acceptance criteria

- On-hand quantity can be reconstructed from opening balance and stock movements.
- Unit conversion is explicit and rejects dimensionally invalid conversions.
- Reprocessing the same completed order does not consume ingredients twice.
- Historical order margin does not change when current recipe/cost changes.
- Receiving updates stock and payable/import reference consistently or not at all.
- Every adjustment/waste/override has actor, reason, and approval where threshold requires.
