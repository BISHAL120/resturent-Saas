# `/api/finance` — API Reference

Base path: `/api/finance`
Folder: `app/api/finance/`

## Endpoints in this folder: 0

> Conventions, error envelope, identity headers, money, pagination → see [`app/api/README.md`](../../README.md).

This folder has no `route.ts` at this level — it only hosts the finance subresources:

- [`/api/finance/sales`](./sales/api-docs.md) — aggregated sales report
- [`/api/finance/refunds`](./refunds/api-docs.md) — list & create refunds
- [`/api/finance/expenses`](./expenses/api-docs.md) — list & create expenses
- [`/api/finance/cash-drawers`](./cash-drawers/api-docs.md) — list & open cash drawers
- [`/api/finance/cash-drawers/:drawerId/close`](./cash-drawers/[drawerId]/close/api-docs.md) — close drawer (variance)
