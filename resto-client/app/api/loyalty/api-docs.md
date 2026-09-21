# `/api/loyalty` — API Reference

Base path: `/api/loyalty`
Folder: `app/api/loyalty/`

## Endpoints in this folder: 0

> Conventions, error envelope, identity headers, money, pagination → see [`app/api/README.md`](../../README.md).

This folder has no `route.ts` at this level — it only hosts the loyalty subresources:

- [`/api/loyalty/accounts/:customerId`](./accounts/[customerId]/api-docs.md) — get-or-create a loyalty account
- [`/api/loyalty/ledger/:customerId`](./ledger/[customerId]/api-docs.md) — append-only points history
