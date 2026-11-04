# Architecture — Restaurant Management Platform

> This file is a pointer. The maintained architecture documentation lives in
> [docs/architecture/overview.md](docs/architecture/overview.md).

## Snapshot

- **Modular monolith** on Next.js 16 (App Router, `proxy.ts`), PostgreSQL + Prisma,
  Better Auth, TanStack Query, zod.
- **Five surfaces**: guest storefront, Admin, Manager, Waiter ("staff"), Kitchen —
  each with its own routes, shell, query layer and `/api/v1/<role>` namespace.
- **Bounded modules** under `modules/` (contracts → rules → service → repository),
  owner of its tables, callable only through its `index.ts` facade, with an
  outbox table for future extraction.
- **No mock domain**: every screen reads and writes the versioned API. Seed data is
  the only fixture source.

## Documentation map

| Document | Content |
|---|---|
| [docs/architecture/overview.md](docs/architecture/overview.md) | system context, planes, request lifecycle |
| [docs/architecture/modules.md](docs/architecture/modules.md) | ownership table, dependency rules |
| [docs/architecture/security.md](docs/architecture/security.md) | controls, guarantees, known gaps |
| [docs/architecture/extraction.md](docs/architecture/extraction.md) | how a module becomes a microservice |
| [docs/api/README.md](docs/api/README.md) | API conventions and error catalogue |
| [docs/features/](docs/features) | per-module explanation docs |
| [docs/testing.md](docs/testing.md) | test layers and commands |

## Current quality gates

`pnpm verify` = typecheck + lint + legacy tests + unit + integration + HTTP + build.
`pnpm docs:api:check` keeps the endpoint reference in sync with the contracts.
