# RestoOS Frontend

The customer storefront and staff panels for RestoOS. This repository is
frontend-only: all persistence, authentication and business logic live in the
sibling Express service at [`../resto-server`](../resto-server).

## Stack

Next.js 16 (App Router, `proxy.ts`) · React 19 · TypeScript · Tailwind 4 ·
TanStack Query · Better Auth client · zod.

## How the frontend talks to Express

Browser requests stay same-origin:

```text
browser -> /api/* -> app/api/[...path]/route.ts -> EXPRESS_API_URL
```

The proxy preserves the tenant host, cookies, `Origin`, idempotency keys and
guest tokens. Server components and server actions use
`lib/api/express.ts` with the same incoming headers.

The Express service must be configured for this app's public host:

```env
ROOT_DOMAIN=localhost:3000
BETTER_AUTH_URL=http://localhost:3000
TRUST_PROXY=true
COOKIE_SECURE=false          # true in production under HTTPS
```

Better Auth cookies are host-only. Keep the API behind this same-origin proxy;
do not move it to a different `api.` hostname without redesigning cookies and
tenant routing.

## Quick start

Start the Express API first:

```bash
cd ../resto-server
cp .env.example .env
# set DATABASE_URL and BETTER_AUTH_SECRET, then configure the host values above
pnpm db:deploy
pnpm dev
```

Then run this app:

```bash
pnpm install
cp .env.example .env       # EXPRESS_API_URL=http://localhost:4000
pnpm dev
```

Apex: <http://localhost:3000>

Create the first workspace from the landing/sign-in screen, then use the tenant
host it gives you.

## What lives here

```text
app/(main)              apex: landing, sign in, workspace creation
app/tenant/[slug]       storefront + admin / manager / waiter / kitchen
app/api/[...path]       same-origin proxy to the Express API
components              UI, dashboard queries and feature views
lib/api/client.ts       browser envelope client
lib/api/express.ts      server-component/server-action client
lib/tenant/server.ts    session/tenant/role guards backed by Express context
proxy.ts                host routing, CSP, tenant headers
```

There is no Prisma schema, database client, Better Auth server, Next API
business route or seed script in this repository.

## Scripts

| Command | Purpose |
|---|---|
| `pnpm dev` / `pnpm build` / `pnpm start` | Next.js lifecycle |
| `pnpm typecheck` | TypeScript check |
| `pnpm lint` | ESLint |
| `pnpm test` | Frontend unit tests |
| `pnpm test:coverage` | Unit tests with coverage |
| `pnpm test:e2e` | Playwright docs/UI flow tests |
| `pnpm test:e2e:install` | Install the Chromium build used by Playwright |
| `pnpm verify` | typecheck + lint + unit tests + build |

## Guest ordering end-to-end test

`tests/e2e/guest-ordering.spec.ts` drives the full journey: storefront → cart →
checkout → tracking, then a manager accepts the order and the kitchen marks it
ready. It is opt-in (`E2E_ORDERING=1`) because it needs the seeded demo tenant
and the Express API running.

```bash
# terminal 1 — database + API on :4000
cd ../resto-server
pnpm db:deploy
pnpm db:seed
# Playwright serves the client on :3100, so tenant hosts are *.localhost:3100.
NODE_ENV=development ROOT_DOMAIN=localhost:3100 \
  BETTER_AUTH_URL=http://localhost:3100 pnpm dev

# terminal 2 — install Chromium once, then run the journey
cd ../resto-client
pnpm test:e2e:install
E2E_ORDERING=1 pnpm test:e2e
```

Playwright starts the client on `http://localhost:3100` and reaches the demo
tenant at `http://demo.localhost:3100`. The client's `EXPRESS_API_URL` must point
at the running API (default `http://localhost:4000`). The API's `ROOT_DOMAIN`
must match the Playwright port or it will not resolve the `demo` tenant. Without
`E2E_ORDERING=1` this spec is skipped and the docs suite still runs.


## Environment

| Variable | Purpose |
|---|---|
| `EXPRESS_API_URL` | Server-side Express origin, e.g. `http://localhost:4000` |
| `EXPRESS_PROXY_SECRET` | Optional shared proxy secret for `x-proxy-secret` |
| `NEXT_PUBLIC_ROOT_DOMAIN` | Public apex host for tenant subdomains |

See [docs/api/README.md](docs/api/README.md) for the API contract and
[`../resto-server/README.md`](../resto-server/README.md) for the backend.
