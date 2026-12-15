# resturent-Saas

Monorepo for the restaurant SaaS — the Next.js client and the Express/Prisma API live side by side.

| Folder | Stack |
| --- | --- |
| [`resto-client/`](./resto-client) | Next.js (App Router), React, Tailwind, shadcn/ui |
| [`resto-server/`](./resto-server) | Express, Prisma, better-auth, Vitest |

Each project is self-contained with its own `package.json` and environment files, so run commands from inside the relevant folder:

```sh
cd resto-client && pnpm dev
cd resto-server && pnpm dev
```

Copy `.env.example` to `.env` in each project before running it locally.

## Production deployment

The production stack — Dockerfiles, `docker-compose.prod.yml`, environment
checklist, wildcard-tenant TLS, reverse proxy snippets (Caddy/nginx), migrations,
backups, scaling caveats and rollback — is documented in
[DEPLOYMENT.md](./DEPLOYMENT.md).

## Run locally in 5 minutes

Prerequisites: Node.js 22+, pnpm 10+ and PostgreSQL 15+. The API's
`.env.example` points at PostgreSQL on **localhost:5434** with database `resto`
and user/password `resto`/`resto`. If you do not already run one, start the
bundled container:

```sh
cd resto-server
docker compose up -d postgres
```

### API (terminal 1)

```sh
cd resto-server
pnpm install
cp .env.example .env     # set BETTER_AUTH_SECRET to 32+ random characters
pnpm db:deploy           # apply migrations
pnpm db:seed             # create the demo restaurant (idempotent)
pnpm dev                 # http://localhost:4000
```

### Web client (terminal 2)

```sh
cd resto-client
pnpm install
cp .env.example .env
pnpm dev                 # http://localhost:3000
```

### URLs

| URL | What |
| --- | --- |
| <http://localhost:3000> | Apex: landing, sign in, create workspace |
| <http://demo.localhost:3000> | Demo storefront (browse and order) |
| <http://demo.localhost:3000/login> | Demo staff login |
| <http://demo.localhost:3000/admin> | Admin panel |
| <http://demo.localhost:3000/manager> | Manager panel |
| <http://demo.localhost:3000/waiter> | Waiter panel |
| <http://demo.localhost:3000/kitchen> | Kitchen display |

`demo.localhost` resolves to `127.0.0.1` in current browsers. If yours does
not, add `127.0.0.1 demo.localhost` to `/etc/hosts`.

### Demo credentials

| Role | Email | Password | Lands on |
| --- | --- | --- | --- |
| Admin | `admin@demo.local` | `DemoAdmin123!` | `/admin` |
| Manager | `manager@demo.local` | `DemoManager123!` | `/manager` |
| Waiter | `waiter@demo.local` | `DemoWaiter123!` | `/waiter` |
| Kitchen | `kitchen@demo.local` | `DemoKitchen123!` | `/kitchen` |

The demo tenant (`demo`) comes with two branches, five menu categories with 22
items, ten tables, three customers, live orders across submitted / preparing /
ready / completed, past visits on both branches, and an active `WELCOME10` promo
code.
`pnpm db:seed` can be run repeatedly: it deletes and recreates only the `demo`
organisation and its four demo accounts, so other tenants are never touched.

## Subscription billing

Restaurant owners pay the SaaS subscription fee through a hosted provider: BDT
owners route to UddoktaPay (one-time checkout per renewal) and other owners to
Paddle recurring subscriptions. Guest food orders are paid manually by staff
through the existing cash/card/wallet ledger and never use a hosted gateway.

With no provider keys the demo trial/manual subscription still works and hosted
checkout returns a clear configuration error. Provider credentials are
server-only and live in `resto-server/.env`. The complete setup — plans env,
architecture, webhook URLs and Paddle events, UddoktaPay renewal, sandbox
testing, gating and the security model — is in [PAYMENTS.md](./PAYMENTS.md).

## Table QR ordering

Printed table QR codes open the storefront with the table bound. Codes are
HMAC-signed over the workspace, branch, table and a rotation version, so staff
can rotate or revoke a table's code and every old print stops working. Dine-in
checkout re-validates the token server-side at order creation.

Token format, URL scheme, printing/rotation flow, API endpoints and the signing
secret are documented in [QR.md](./QR.md).

## Realtime updates

Staff panels and the guest order-tracking page receive pushed updates over a
WebSocket instead of relying on polling. The browser fetches a short-lived,
single-use ticket through the normal `/api` proxy, then connects directly to the
API's `/api/v1/realtime/ws` endpoint; staff sockets see their tenant and guest
sockets see exactly one order. Polling remains as a fallback whenever the
socket is down.

Architecture, event catalogue, protocol, auth model, environment variables,
local verification and production notes are in [REALTIME.md](./REALTIME.md).

## Branch reporting

`GET /api/v1/admin/reports/branches/comparison?from&to` returns one row per
branch for an Admin (owner) caller. `from` and `to` are ISO dates, default to the
last 30 days and are capped at a 366-day range. Every query is scoped to the
caller's organisation.

Definitions match the existing reporting endpoints:

- **Recognised orders** — every order except `cancelled` (the same rule used by
  the finance summary, daily sales and menu-performance reports).
- **Gross sales** — sum of `Order.subtotalMinor` (item sales before discount,
  tax, service charge, tips or delivery fees).
- **Discounts** — sum of `Order.discountMinor`.
- **Net sales** — gross sales minus discounts.
- **Average ticket** — net sales divided by recognised orders (rounded).
- **Cancelled** — count of cancelled orders in the range.

Each row also carries the channel mix (dine-in / takeaway / delivery order
counts), the top five items by revenue, captured/refunded payments and the
payment method mix. Every metric includes a `delta` block comparing the current
range with the immediately preceding window of equal length; percentages are
`null` when the previous value was zero.

Branches may use different currencies. Each row and its money values carry the
branch currency, and `currencyTotals` always returns totals per currency.
`totals` is only populated when all branches share one currency. The demo seed
uses a single currency.

The admin comparison screen lives at `/admin/branches` with 7, 30 and 90 day
presets, a gross-sales bar chart, delta chips and per-branch top items.
