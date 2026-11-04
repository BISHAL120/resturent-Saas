# Architecture overview

## Product

A multi-tenant restaurant SaaS served from **one Next.js 16 application** on two routing planes:

| Plane | Host | Internal tree | Purpose |
|---|---|---|---|
| Apex | `example.com` | `app/(main)` | marketing, apex sign-in, workspace creation |
| Tenant | `acme.example.com` | `app/tenant/[slug]` | guest storefront + four staff panels |

## Runtime shape

```text
Browser ──► proxy.ts (host → tenant rewrite) ──► app/tenant/[slug]/*
                                                   ├── /          guest storefront
                                                   ├── /admin     owner panel
                                                   ├── /manager   operations panel
                                                   ├── /waiter    floor panel ("staff")
                                                   └── /kitchen   kitchen display
API      ──► app/api/v1/{role}/* ──► modules/* service ──► Prisma ──► PostgreSQL
```

## Module boundaries

Business logic lives in `modules/<domain>/`, not in route handlers or React components:

| File | Responsibility |
|---|---|
| `*.contracts.ts` | zod schemas + route metadata (pure, no server imports) |
| `*.rules.ts` | pure state machines and pricing rules (unit-tested) |
| `*.service.ts` | orchestration, transactions, authorization decisions |
| `*.repository.ts` | Prisma queries, always scoped by `organizationId` |
| `index.ts` | public facade; the only thing other modules may import |

Dependency rules are in [modules.md](modules.md) and enforced by ESLint.

## Request lifecycle (API)

1. `proxy.ts` rebuilds the tenant header from `Host` and rewrites page routes.
2. `defineRoute` assigns a request id.
3. Mutations must be same-origin (Origin or `Sec-Fetch-Site`).
4. Rate limit (fixed window, per IP + route).
5. Tenant resolved from the host, then membership verified for **that** tenant.
6. Role check, then subscription check for non-admins.
7. Body/query/params parsed with the contract's zod schema.
8. Service call; success returns `{ success: true, data }`.
9. Errors map to a stable code + HTTP status (`AppError`).

## Persistence

PostgreSQL through Prisma. Auth, tenancy and billing models are owned by `identity`;
the restaurant domain is owned by its module (see [modules.md](modules.md)).
Migrations live in `prisma/migrations` and are applied with `prisma migrate deploy`.

## Related documents

- [modules.md](modules.md) — ownership table and dependency rules
- [security.md](security.md) — threat model and controls
- [extraction.md](extraction.md) — how a module becomes a microservice
- [../api/README.md](../api/README.md) — API conventions
- [../testing.md](../testing.md) — test layers and commands
