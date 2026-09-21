# `/api/categories` — API Reference

Base path: `/api/categories`
Folder: `app/api/categories/`

## Endpoints in this folder: 0

> Conventions, error envelope, identity headers, money, pagination → see [`app/api/README.md`](../../README.md).

This folder has no `route.ts` at this level — it only hosts the dynamic `[categoryId]` resource.

Endpoints that operate on categories live one level deeper:

- [`/api/categories/:categoryId`](./[categoryId]/api-docs.md) — get/update/hide a single category
- [`/api/menus/:menuId/categories`](../menus/[menuId]/categories/api-docs.md) — list & create categories inside a menu
