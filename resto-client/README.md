# Restaurant Platform

Multi-tenant restaurant SaaS: a guest storefront plus four role-separated staff
panels (Admin, Manager, Waiter, Kitchen) on one Next.js 16 codebase.

## Stack

Next.js 16 (App Router, `proxy.ts`) · React 19 · TypeScript · Tailwind 4 ·
Prisma 6 · PostgreSQL · Better Auth · TanStack Query · zod.

## Status

All five surfaces run on versioned, persisted APIs: guest storefront, Admin,
Manager, Waiter and Kitchen. The browser-mock layer has been removed. Hardening
is in place: enforced nonce CSP, public-write rate limits, invitations, a
coverage gate and Playwright flows. Remaining work is final polish.

See [docs/architecture/overview.md](docs/architecture/overview.md) for the
current design and [docs/architecture/modules.md](docs/architecture/modules.md)
for module ownership.

## Quick start

```bash
pnpm install
cp .env.example .env          # set DATABASE_URL and BETTER_AUTH_SECRET
pnpm db:deploy                # apply migrations
pnpm db:seed                  # demo workspace + four role users
pnpm dev
```

Apex: <http://localhost:3000> · Tenant: <http://saffron-salt.localhost:3000>

Demo users (password `demo-password-123`):

| Role | Email |
|---|---|
| Admin | admin@saffronandsalt.test |
| Manager | manager@saffronandsalt.test |
| Waiter | waiter@saffronandsalt.test |
| Kitchen | kitchen@saffronandsalt.test |

## Scripts

| Command | Purpose |
|---|---|
| `pnpm dev` / `pnpm build` / `pnpm start` | Next.js lifecycle |
| `pnpm typecheck` | TypeScript, no emit |
| `pnpm lint` | ESLint |
| `pnpm test` | legacy domain tests + unit tests |
| `pnpm test:unit` | unit tests (no database) |
| `pnpm test:db` | integration + HTTP contract tests (needs test PostgreSQL) |
| `pnpm test:coverage:all` | all DB-backed suites with enforced coverage thresholds |
| `pnpm test:e2e` | Playwright flows (guest order, waiter/admin sign-in) |
| `pnpm docs:api` | regenerate API docs and openapi.json from contracts |
| `pnpm docs:api:check` | fail when generated docs are stale |
| `pnpm verify` | typecheck + lint + tests + build |
| `pnpm db:deploy` | apply committed migrations |
| `pnpm db:seed` | idempotent demo data |
| `pnpm db:test:up` | local PostgreSQL for integration tests (port 5433) |

## Layout

```text
app/(main)              apex: landing, sign in, workspace creation
app/tenant/[slug]       storefront + admin / manager / waiter / kitchen
app/api/v1              role-scoped JSON APIs
modules/<domain>        contracts, rules, services, repositories
lib/platform            route wrapper, auth context, errors, audit, rate limit
prisma                  schema + migrations + seed
docs                    architecture, features, API reference, testing
tests                   unit, integration, http, e2e
```

## Documentation

- [Architecture](docs/architecture/overview.md)
- [Modules and ownership](docs/architecture/modules.md)
- [Security model](docs/architecture/security.md)
- [API conventions](docs/api/README.md) and [error catalogue](docs/api/errors.md)
- [Testing](docs/testing.md)
- [Microservice extraction](docs/architecture/extraction.md)