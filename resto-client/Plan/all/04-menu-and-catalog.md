# 04 — Menu and Catalog

## Target

Provide an appealing, searchable, accurate menu whose prices, availability, modifiers, dietary information, and branch schedule are operationally trustworthy.

## Requirements

### Guest

- Browse category tabs/sections with sticky search and filters.
- Search item name, description, category, and approved tags.
- Filter vegetarian/vegan/halal and relevant dietary/allergen preferences; do not imply medical guarantees.
- Show image, name, description, base price, option price range, dietary tags, allergens, spice level, prep estimate, popularity/featured state, and availability.
- Open an item detail/customization sheet with required and optional modifier groups.
- Enforce min/max modifier selection, quantity limits, and incompatible combinations.
- Show price changes before adding to cart.
- Preserve browsing position when item sheet closes.
- Gracefully represent sold out, scheduled, hidden, and branch-unavailable items.

## Catalog hierarchy

```text
Menu → Category → Menu item → Variant/price
                            → Modifier groups → Modifier options
                            → Recipe link → Availability rules
```

## Core data

- `Menu`: branch scope, locale, ordering mode, schedule, active version.
- `Category`: name, description, image, position, visibility, schedule.
- `MenuItem`: SKU, names/descriptions by locale, tax category, dietary/allergen facts, media, fulfillment modes.
- `Price`: currency, amount, branch, channel, effective period.
- `ModifierGroup`: required, min/max, repeatability, ordering.
- `ModifierOption`: name, price delta, availability, recipe/stock link.
- `AvailabilityRule`: branch, channel, day/time, inventory/manual status, reason.

### Admin

- CRUD categories, items, prices, variants, modifiers, tags, allergens, schedules, and images.
- Drag ordering with stable positions.
- Duplicate items/menu between branches without sharing mutable records unintentionally.
- Bulk availability and price updates with preview and audit trail.
- Schedule future menus/prices and roll back a published version.
- Mark sold out immediately from admin or kitchen with optional restore time.
- Preview exactly what each branch/channel will show.
- Import/export via validated template in later stage.

## Pricing and availability rules

- Server returns authoritative sellable configuration for branch, channel, and time.
- Cart stores selected item/modifier IDs plus a price snapshot; checkout always reprices.
- Historical order lines retain immutable names, quantities, taxes, and prices even after catalog edits.
- Inventory may automatically mark items constrained, but managers can apply audited override rules.
- Scheduled availability accounts for branch timezone and exceptional closures.

## Routes/screens

- Guest: `/menu`, `/menu/[item-slug]` (shareable where useful).
- Admin: `/admin/menu`, `/admin/menu/items/[id]`, `/admin/menu/categories`, `/admin/menu/modifiers`, `/admin/menu/availability`, `/admin/menu/publishing`.

## Analytics

- Menu/category/item views, search terms with no results, filters, customization opens, add-to-cart, sold-out interest, and item conversion.
- Avoid collecting typed notes as analytics payload.

## Implementation plan

1. Define catalog, modifier, pricing, scheduling, allergen, and immutable order-snapshot contracts.
2. Build public category/search/filter and item customization flows against server availability.
3. Build audited admin CRUD, ordering, media, schedules, availability, and preview.
4. Add versioned publishing, bulk operations, and historical safety checks.
5. Load-test a realistic large menu and verify every branch/channel/time combination.

## Acceptance criteria

- Guest sees only items valid for the resolved branch, channel, schedule, and availability.
- Required modifiers prevent incomplete add-to-cart actions and explain the missing choice.
- Repricing detects any change before order submission and asks for confirmation when total increases or selections become invalid.
- Publishing a new menu never changes historical order lines.
- Marking an item sold out prevents new checkout but does not corrupt existing orders.
- Search/filter/category navigation remains responsive on a realistic large menu.
