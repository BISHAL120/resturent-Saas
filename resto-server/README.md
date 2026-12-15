# RestoOS Express API

Standalone, security-first REST API for the RestoOS restaurant platform. It
replaces the Next.js route handlers with an Express 5 service while preserving
the existing Prisma schema, tenant model and business behavior.

## What is included

- Better Auth authentication only: email/password sessions with host-scoped,
  HttpOnly cookies.
- App-owned workspaces, members, roles and invitations; the tenant is resolved
  from the request host and the gate is workspace membership.
- Admin, Manager, Waiter, Kitchen and guest storefront APIs.
- Menu, floor/tables, orders, KDS, service requests, inventory/recipes, offers,
  customers, employees, finance/reporting, settings and invitations.
- Manual payment ledger for cash/card/wallet and refunds. Guest orders are paid
  manually; they never use a hosted gateway.
- Owner subscription billing: BDT owners check out through UddoktaPay, other
  owners through Paddle recurring subscriptions. Plans, invoices, trials,
  grace and lazy access gating live in `src/modules/billing/`.
- Audit trail, domain events, idempotency, role checks, member activation,
  subscription gating, rate limits and generated OpenAPI docs.

## Requirements

- Node.js 22+
- PostgreSQL 15+
- pnpm 10+

## Quick start

```bash
pnpm install
cp .env.example .env
# Set DATABASE_URL, BETTER_AUTH_SECRET, BETTER_AUTH_URL and ROOT_DOMAIN
pnpm db:deploy
pnpm db:seed   # optional demo tenant + staff accounts
pnpm dev
```

The API listens on `http://localhost:4000` by default.

`pnpm db:seed` creates (or refreshes) the `demo` tenant with a branch, menu,
tables, customers, sample orders and four staff accounts. It is idempotent and
only touches demo data; see the root README for the credentials and URLs. To
start from an empty database instead, skip the seed and create the first
workspace through `POST /api/workspaces` (or the client onboarding screen).

## Hosts and cookies

The tenant is derived from the validated `Host` header. A tenant is
`{slug}.{ROOT_DOMAIN}`:

```text
apex:   http://localhost:4000
tenant: http://acme.localhost:4000
```

Better Auth cookies are host-only by design. To use the Next.js client on a
different origin, put Express behind a reverse proxy/rewrite that preserves
`Host`, `Origin` and `X-Forwarded-*`. An `api.example.com` deployment cannot
share host-scoped tenant cookies without a client/cookie redesign. See
[docs/integration/nextjs.md](docs/integration/nextjs.md).

## Architecture

```text
route -> controller -> service -> repository
```

- `src/modules/<domain>/<domain>.routes.ts` — Express paths and `defineRoute`.
- `src/modules/<domain>/<domain>.controller.ts` — transport-to-service mapping.
- `src/modules/<domain>/<domain>.service.ts` — business rules and transactions.
- `src/modules/<domain>/<domain>.repository.ts` — Prisma queries scoped by
  `organizationId`.
- `src/core/` — request security, validation, errors, logging, contract registry.
- `src/lib/` — Prisma, RBAC, plans, tenant helpers and platform primitives.

`defineRoute` applies the same pipeline to every `/api/v1` endpoint: request id,
origin/CSRF check, rate limit, tenant/auth resolution, Zod validation and the
standard response envelope.

## Guest loyalty, reviews and profile

- Loyalty is an append-only `LoyaltyEntry` ledger keyed by `(organizationId,
  orderId, reason)`. A completed order earns one stamp; retries and duplicate
  completion transitions cannot earn twice. Five stamps are worth a 10% subtotal
  discount, which reuses the Offer percentage rules. Checkout sends
  `redeemLoyalty: true`; the server locks the customer row, re-checks the
  balance, deducts 5 stamps and refuses to go negative. The reward stacks with an
  offer code, capped at the subtotal, and is redeemable once per order.
- Guests can review a completed order once. Auth is the order tracking token or
  the visitor linked to that order. Reviews are `visible` or `hidden`; the
  storefront only lists visible reviews and their average.
- `GET /api/v1/storefront/orders?visitorId=...` returns the visitor's own order
  history with current item availability for reorder, never contact details.
  `GET /api/v1/storefront/profile/contact` only returns saved contact details
  when presented with a tracking token for one of that visitor's orders.

## Security

- Secrets are validated at boot; `BETTER_AUTH_SECRET` must be at least 32 chars.
- Helmet security headers, strict CORS allowlist, same-origin mutation guard.
- Host validation and tenant membership checks on every tenant route.
- Better Auth handles authentication only; workspaces, members, roles and
  invitations are owned by this service.
- Inactive members cannot read panel data; Admin approval is required.
- Role and subscription checks, last-admin protection, immutable tenant slug.
- 64 KB JSON body limit, strict Zod schemas, stable error envelope.
- Auth/guest/workspace rate limits; in-memory by default, so run one API
  process or place a shared limiter in front for multi-instance deployments.
- Audit logs and domain events for mutations; idempotency for order/payment
  writes; guest tracking tokens are hashed and compared in constant time.
- Provider callbacks bypass tenant/session auth but keep rate limits: Paddle
  webhooks require a valid raw-body HMAC, and UddoktaPay callbacks only trigger
  a server-side verify. Provider secrets are never logged.

See [docs/architecture/security.md](docs/architecture/security.md).

## API documentation

- [docs/api/README.md](docs/api/README.md)
- Generated endpoint pages in `docs/api/`
- `openapi.json`

Regenerate after contract changes:

```bash
pnpm docs:api
pnpm docs:api:check
```

## Tests

```bash
pnpm test             # unit + integration/HTTP/security
pnpm test:unit
pnpm test:http
pnpm test:security
pnpm typecheck
pnpm lint
pnpm build
pnpm verify
```

DB-backed tests use `DATABASE_URL` from `.env.test` (see
`.env.test.example`). Each test truncates its own fixtures; no seed data is
required.

## Scripts

| Command | Purpose |
|---|---|
| `pnpm dev` | Watch-mode Express server |
| `pnpm build` / `pnpm start` | Production build and run |
| `pnpm typecheck` | TypeScript check |
| `pnpm lint` | ESLint |
| `pnpm test` | Unit + HTTP/security suites |
| `pnpm test:unit` / `test:http` / `test:security` | Focused suites |
| `pnpm db:deploy` | Apply migrations |
| `pnpm db:migrate` | Create/apply a development migration |
| `pnpm db:seed` | Create/refresh the demo tenant and staff accounts |
| `pnpm docs:api` | Regenerate OpenAPI and API pages |
| `pnpm check:routes` | Assert every contract is registered |
| `pnpm verify` | Typecheck + lint + tests + route check + build |

## Environment

| Variable | Required | Purpose |
|---|---|---|
| `DATABASE_URL` | yes | PostgreSQL connection |
| `BETTER_AUTH_SECRET` | yes | ≥32 random characters |
| `BETTER_AUTH_URL` | yes | Public API origin used by Better Auth |
| `ROOT_DOMAIN` | yes | Apex host, including port |
| `PORT` | no | Default `4000` |
| `CORS_ORIGINS` | no | Exact browser origins, comma separated |
| `TRUSTED_ORIGINS` | no | Additional Better Auth origins |
| `TRUST_PROXY` | no | Trust one reverse-proxy hop |
| `TRUST_TENANT_HEADER` | no | Accept internal proxy tenant routing |
| `TENANT_HEADER_SECRET` | when proxy header is enabled | Shared proxy secret |
| `COOKIE_SECURE` | prod | Must be true in production |
| `LOG_LEVEL` | no | pino level |
| `PAYMENTS_PUBLIC_BASE_URL` | no | Public API origin for subscription webhooks/returns |
| `BILLING_CLIENT_RETURN_URL` | no | Client billing page after an UddoktaPay return |
| `UDDOKTAPAY_BASE_URL` / `UDDOKTAPAY_API_KEY` | no | Enable BDT subscription checkout |
| `UDDOKTAPAY_CHECKOUT_PATH` / `UDDOKTAPAY_VERIFY_PATH` | no | Per-installation API paths |
| `PADDLE_API_KEY` / `PADDLE_WEBHOOK_SECRET` | no | Enable USD subscription checkout/webhooks |
| `PADDLE_ENVIRONMENT` | no | `sandbox` (default) or `live` |
| `PADDLE_TAX_CATEGORY` | no | Paddle tax category (default `standard`) |
| `PADDLE_WEBHOOK_TOLERANCE_SECONDS` | no | Signature clock tolerance (default 300) |
| `PADDLE_PRICE_*` | no | Catalog recurring price ids per plan/interval |
| `BILLING_PLANS_JSON` | no | Replace the demo plan catalogue |
| `BILLING_TRIAL_DAYS` / `BILLING_GRACE_DAYS` | no | Trial and grace defaults |

## Docker

```bash
docker compose up --build
```

The API container runs `prisma migrate deploy` before starting. Provide the
environment values through `.env`; run `pnpm db:seed` separately if you want the
demo tenant.
