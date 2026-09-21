# `/api/menu` — API Reference

Base path: `/api/menu`
Folder: `app/api/menu/`

## Endpoints in this folder: 0

> Conventions, error envelope, identity headers, money, pagination → see [`app/api/README.md`](../../README.md).

This folder has no `route.ts` at this level — it only hosts the menu-data subresources. Use these sibling endpoints:

- [`/api/menu/allergens`](./allergens/api-docs.md) — list & create allergens
- [`/api/menu/modifier-groups`](./modifier-groups/api-docs.md) — list & create modifier groups
- [`/api/menu/items`](./items/api-docs.md) — list & create menu items
- [`/api/menu/items/:itemId`](./items/[itemId]/api-docs.md) — get/update/soft-delete a menu item
- [`/api/menu/items/:itemId/allergens`](./items/[itemId]/allergens/api-docs.md) — attach an allergen
- [`/api/menu/items/:itemId/availability`](./items/[itemId]/availability/api-docs.md) — sold-out switch
- [`/api/menu/items/:itemId/modifier-groups`](./items/[itemId]/modifier-groups/api-docs.md) — attach modifier groups
- [`/api/menu/items/:itemId/prices`](./items/[itemId]/prices/api-docs.md) — per-channel prices
