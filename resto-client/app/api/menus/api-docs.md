# `/api/menus` — API Reference

Base path: `/api/menus`
Folder: `app/api/menus/`

## Endpoints in this folder: 0

> Conventions, error envelope, identity headers, money, pagination → see [`app/api/README.md`](../../README.md).

This folder has no `route.ts` at this level — it only hosts the dynamic `[menuId]` resource.

Top-level menu-management endpoints live under the branch scope:

- [`/api/branches/:branchId/menus`](../branches/[branchId]/menus/api-docs.md) — list and create menus under a branch
- [`/api/menus/:menuId/categories`](./[menuId]/categories/api-docs.md) — list & create categories inside a menu

Single-menu operations (GET/PATCH/DELETE by ID) are currently exposed through the menu item endpoints, which always include their parent menu in the response.
