# Restaurant Management — REST API

A modular REST API built on Next.js App Router route handlers, backed by
Prisma + PostgreSQL (Neon). Every endpoint ships with a JSDoc block at the
top of its `route.ts` describing the path, method, request body, response
shape, and an `@since` stamp.

## Conventions

### Response Envelope

Every endpoint returns one of two shapes:

```jsonc
// 2xx — successful response
{ "success": true, "data": <T> }

// 4xx / 5xx — error
{
  "success": false,
  "error": { "code": "VALIDATION_ERROR", "message": "...", "details": {...} }
}
```

Standard error codes:
- `VALIDATION_ERROR` — request failed schema validation (400)
- `NOT_FOUND` — entity lookup failed (404)
- `CONFLICT` — uniqueness constraint or business rule violation (409)
- `UNAUTHORIZED` — (defined, not enforced in this milestone) (401)
- `FORBIDDEN` — (defined, not enforced) (403)
- `GONE` — resource has been retired (410)
- `RATE_LIMIT` — (defined, not enforced) (429)
- `INTERNAL_ERROR` — anything else (500)

### Money

All monetary values are **integer minor units** (cents). Currency is a separate
field on every entity that carries one. There are no floats anywhere.

### Identity (no auth)

Identity is read from trusted request headers:

| Header | Source | Used by |
|---|---|---|
| `x-visitor-id` | anonymous browser/app | cart, visit |
| `x-visit-id` | active session | cart, order |
| `x-customer-id` | logged-in customer | orders, loyalty |
| `x-employee-id` | staff action | KDS, workforce |
| `x-branch-id` | active branch | multi-branch filtering |

Authentication and authorization are intentionally not enforced in this
milestone. The helpers in `app/api/_shared/identity.ts` are ready for them
to be added later without breaking callers.

### Pagination

Cursor-based, encoded in the URL as `?cursor=<id>&limit=<n>`. The envelope
includes `nextCursor: <id> | null`.

### Date Serialization

All `DateTime` fields leave the API as ISO-8601 strings. Nullable dates
appear as `null`.

## Shared Infrastructure (`app/api/_shared/`)

| File | Purpose |
|---|---|
| `envelope.ts` | `ok()` / `fail()` response helpers + type defs |
| `errors.ts` | `ApiError` base + typed subclasses (`NotFoundError`, `ConflictError`, ...) |
| `handler.ts` | `withApi(fn)` — wraps every handler, normalizes errors |
| `validate.ts` | `parseJson`, `parseQuery`, `parseParams` with Zod |
| `identity.ts` | Header readers + actor context |
| `audit.ts` | Append-only audit log writer (never throws) |
| `pagination.ts` | Cursor helpers (`paginationSchema`, `buildNextCursor`) |
| `money.ts` | Minor/major conversion + BPS discount |
| `codes.ts` | Short-ref generators (`ORD-XXXXXX`) |
| `pricing.ts` | Server-side pricing engine (tax + service) |
| `order-state.ts` | Order state machine for transitions |

## Endpoint Catalog

All routes live under `app/api/`. Every `route.ts` has JSDoc at the top.
Browse them grouped by module below.

### Foundation

| Method | Path | Summary |
|---|---|---|
| GET | `/api/health` | Liveness check + DB ping |

### Auth & Onboarding

| Method | Path | Summary |
|---|---|---|
| _catch-all_ | `/api/auth/[...all]` | Better Auth sign-in / sign-up / session / org / invites |
| POST | `/api/signup/organization` | Self-serve tenant onboarding (anonymous) |
| POST | `/api/invitations` | Invite user to active org (owner/admin) |
| GET / DELETE | `/api/invitations/{id}` | Fetch / cancel invitation |
| POST | `/api/invitations/accept` | Accept invitation, become member |
| POST | `/api/sessions/switch-organization` | Switch active org for the session |

### Tenancy

| Method | Path | Summary |
|---|---|---|
| GET, POST | `/api/organizations` | List / create organizations |
| GET, PATCH, DELETE | `/api/organizations/{id}` | Org CRUD |
| GET, POST | `/api/organizations/{id}/branches` | List / create branches (nested) |
| GET | `/api/branches` | List branches (filter by org) |
| GET, PATCH, DELETE | `/api/branches/{id}` | Branch CRUD |
| GET, POST | `/api/branches/{id}/floors` | Floors nested under branch |
| GET, POST | `/api/branches/{id}/tables` | Tables nested under branch |
| GET, PUT | `/api/branches/{id}/hours` | Branch hours |
| GET, PATCH, DELETE | `/api/floors/{id}` | Floor CRUD |
| GET, PATCH, DELETE | `/api/tables/{id}` | Table CRUD |

### Entry & Identity

| Method | Path | Summary |
|---|---|---|
| GET, POST | `/api/visitors` | Create or fetch current visitor |
| GET, POST | `/api/visits` | List / create visits |
| GET, PATCH | `/api/visits/{id}` | Visit CRUD |
| GET, POST | `/api/branches/{id}/entry-points` | Entry points (QR / NFC) |
| POST | `/api/entry-points/resolve` | Token → branch/table |
| GET, POST | `/api/tables/{id}/sessions` | Table sessions |
| GET, PATCH | `/api/table-sessions/{id}` | Session lifecycle |

### Customers (CRM)

| Method | Path | Summary |
|---|---|---|
| GET, POST | `/api/customers` | List / create customers |
| GET, PATCH, DELETE | `/api/customers/{id}` | Customer CRUD |
| GET, POST | `/api/customers/{id}/contacts` | Customer contacts |
| GET, PUT | `/api/customers/{id}/preferences` | Preferences (upsert) |
| POST | `/api/customers/{id}/identity-links` | Link visitor → customer |

### Menu Catalog

| Method | Path | Summary |
|---|---|---|
| GET, POST | `/api/branches/{id}/menus` | Menus per branch |
| GET, POST | `/api/menus/{id}/categories` | Categories per menu |
| GET, PATCH, DELETE | `/api/categories/{id}` | Category CRUD |
| GET, POST | `/api/menu/items` | Menu items (filterable) |
| GET, PATCH, DELETE | `/api/menu/items/{id}` | Item CRUD |
| GET, PUT | `/api/menu/items/{id}/availability` | Availability toggle |
| GET, POST | `/api/menu/items/{id}/prices` | Per-channel prices |
| GET, POST | `/api/menu/allergens` | Allergen list / create |
| POST | `/api/menu/items/{id}/allergens` | Attach allergen |
| GET, POST | `/api/menu/modifier-groups` | Modifier groups |
| GET, POST | `/api/menu/items/{id}/modifier-groups` | Attach modifier group |

### Carts

| Method | Path | Summary |
|---|---|---|
| GET, POST | `/api/carts` | List / create carts |
| GET, PATCH, DELETE | `/api/carts/{id}` | Cart with totals |
| GET, POST | `/api/carts/{id}/items` | List / add items |
| PATCH, DELETE | `/api/carts/{id}/items/{itemId}` | Update / remove item |

### Checkout & Orders

| Method | Path | Summary |
|---|---|---|
| POST | `/api/checkout/price` | Server-priced preview |
| POST | `/api/checkout/submit` | Atomic order creation (idempotent) |
| GET | `/api/orders` | List orders (filterable) |
| GET | `/api/orders/{id}` | Full order DTO |
| GET | `/api/orders/{id}/items` | Order line items |
| GET, POST | `/api/orders/{id}/transitions` | State machine |
| GET, POST | `/api/orders/{id}/payments` | Payments |

### Kitchen Display & Service Requests

| Method | Path | Summary |
|---|---|---|
| GET | `/api/kds` | Kitchen queue (branch/station/status filters) |
| GET, POST | `/api/service-requests` | Guest service requests |
| GET, PATCH, DELETE | `/api/service-requests/{id}` | Lifecycle |

### Offers & Loyalty

| Method | Path | Summary |
|---|---|---|
| GET, POST | `/api/offers` | Offers |
| GET, PATCH, DELETE | `/api/offers/{id}` | Offer CRUD |
| GET, POST | `/api/offers/{id}/redemptions` | Redemption log |
| GET | `/api/loyalty/accounts/{customerId}` | Auto-creates |
| GET, POST | `/api/loyalty/ledger/{customerId}` | Append-only ledger |

### Inventory, Recipes & Procurement

| Method | Path | Summary |
|---|---|---|
| GET, POST | `/api/ingredients` | Ingredient CRUD |
| GET, PATCH | `/api/ingredients/{id}` | Single ingredient |
| GET, POST | `/api/ingredients/{id}/movements` | Append-only stock movements |
| GET, POST | `/api/recipes` | Recipe CRUD |
| GET, PATCH | `/api/recipes/{id}` | Single recipe |
| GET, POST | `/api/suppliers` | Suppliers |
| GET, PATCH | `/api/suppliers/{id}` | Single supplier |
| GET, POST | `/api/purchase-orders` | PO CRUD |
| GET, PATCH | `/api/purchase-orders/{id}` | Single PO |

### Finance

| Method | Path | Summary |
|---|---|---|
| GET | `/api/finance/sales` | Sales summary aggregation |
| GET, POST | `/api/finance/refunds` | Refunds |
| GET, POST | `/api/finance/cash-drawers` | Open cash drawers |
| POST | `/api/finance/cash-drawers/{id}/close` | Close drawer (computes variance) |
| GET, POST | `/api/finance/expenses` | Expense CRUD |

### Workforce

| Method | Path | Summary |
|---|---|---|
| GET, POST | `/api/roles` | Role CRUD |
| GET, POST | `/api/employees` | Employee CRUD |
| GET, PATCH | `/api/employees/{id}` | Single employee |
| GET, POST | `/api/employees/{id}/roles` | Role assignments |
| GET, POST | `/api/employees/{id}/shifts` | Shift scheduling |
| GET, POST | `/api/employees/{id}/attendance` | Clock-in/out |

## Smoke Tests

The `scripts/` directory contains per-module smoke tests that exercise the
live HTTP endpoints against a running dev server. Each prints `PASS`/`FAIL`
per assertion and exits non-zero on any failure.

```bash
# Start the dev server
PORT=3500 pnpm dev

# In another shell
BASE=http://localhost:3500 node scripts/smoke-menu.mjs
BASE=http://localhost:3500 node scripts/smoke-carts.mjs
BASE=http://localhost:3500 node scripts/smoke-orders.mjs
BASE=http://localhost:3500 node scripts/smoke-kds-sr.mjs
BASE=http://localhost:3500 node scripts/smoke-offers-loyalty.mjs
BASE=http://localhost:3500 node scripts/smoke-inventory.mjs
BASE=http://localhost:3500 node scripts/smoke-finance.mjs
BASE=http://localhost:3500 node scripts/smoke-workforce.mjs
BASE=http://localhost:3500 node scripts/smoke-auth.mjs
```

## Database

```bash
# Generate client after schema changes
pnpm db:generate

# Create a migration
pnpm prisma migrate dev --name <name>

# Apply schema without migration (dev only)
pnpm db:push

# Open Prisma Studio
pnpm db:studio

# Seed
pnpm db:seed

# Reset (dev only)
pnpm db:reset
```

`prisma/schema.prisma` mirrors canonical IDs from `Plan/`. All money is
stored as `Int` minor units. Every table includes `createdAt`, `updatedAt`,
and optional `deletedAt` for soft delete. Foreign-key cascade rules are
configured to avoid orphans.

## Out of Scope (this milestone)

- Authentication & authorization enforcement
- Real payment provider integration
- Webhook receivers
- WebSocket / SSE real-time updates
- File upload endpoints
- Email / SMS provider integration
- Tax engine
- Multi-currency
- Native mobile apps

These are scheduled for follow-up milestones per `Plan/16-platform-architecture-data-and-security.md`.

## Authentication & Tenant Onboarding

Identity and multi-tenant membership are managed by
[Better Auth](https://better-auth.com). The `organization` plugin gives us
multi-tenant membership, invitations, and active-organization switching
out of the box. The session cookie (`rmp.session_token`) carries the
authenticated identity; route handlers resolve the active organization
from `session.session.activeOrganizationId`.

### Layered model

| Layer | Owns | Tables |
|---|---|---|
| **Better Auth** (identity) | users, sessions, accounts, verifications | `User`, `Session`, `Account`, `Verification` |
| **Better Auth org plugin** (membership) | orgs, members, invitations | `Organization` (BA), `Member`, `Invitation` |
| **App** (tenant data) | org metadata, branches, menu, orders, ... | `Organization` (id matched), `Branch`, ... |

The Better Auth `Organization` and the app `Organization` share the **same
id** — created together in one transaction during signup.

### Tenant guard — `withTenant(handler)`

Every authenticated route is wrapped:

```ts
export const GET = withApi(withTenant(async (req, ctx) => {
  // ctx.tenant = { userId, organizationId, role, ... }
  //                 ↑ guaranteed by withTenant; throws 401/403 otherwise
  const orders = await prisma.order.findMany({
    where: { branch: { organizationId: ctx.tenant.organizationId } },
  })
  return ok({ items: orders })
}))
```

`withTenant` (in `app/api/_shared/tenant-guard.ts`):

1. Reads the session via Better Auth's `auth.api.getSession`.
2. Resolves `activeOrganizationId` from `session.session.activeOrganizationId`.
3. Verifies membership via `auth.api.listOrganizations`.
4. Injects `ctx.tenant` into the handler context.

### Edge protection — `proxy.ts`

Next.js 16+ `proxy.ts` at the project root uses Better Auth's
`getSessionCookie()` (cookie-only check, no DB) to redirect unauthenticated
visitors from `/dashboard/*` and `/admin/*` to `/sign-in`. Full session
validation happens server-side inside `withTenant`.

### Onboarding flow

```
┌─────────────────────────────────────┐
│ POST /api/signup/organization       │  anonymous → creates everything
│  → { userId, organizationId,        │  in one transaction
│      branchId, employeeId }         │
└─────────────────────────────────────┘
                │
                ▼
┌─────────────────────────────────────┐
│ POST /api/auth/sign-in/email        │  sets rmp.session_token cookie
└─────────────────────────────────────┘
                │
                ▼
┌─────────────────────────────────────┐
│ POST /api/sessions/switch-organization │  marks org active for this session
│  → { organizationId }               │
└─────────────────────────────────────┘
                │
                ▼
       all `withTenant` routes are now scoped to that org
```

### Adding members

```
owner/admin:  POST /api/invitations   → email + role → invitation row
invitee:      POST /api/auth/sign-up/email (if new user) + sign-in
              POST /api/invitations/accept   → member row created
```

## Per-folder Documentation

Every folder under `app/api/` ships its own `api-docs.md` describing the
endpoints (request body, response shape, errors) implemented by the
`route.ts` files at that exact level. Sub-folders inherit no documentation
from the parent — each must be opened individually. Use the index below
to jump directly to the folder you care about.

> Stub folders (no `route.ts` at that level) link to the nested endpoint(s).

### Foundation
- [`app/api/health/api-docs.md`](./health/api-docs.md) — GET liveness + DB ping

### Auth & Onboarding
- [`app/api/auth/api-docs.md`](./auth/api-docs.md) — Better Auth catch-all handler
- [`app/api/signup/organization/api-docs.md`](./signup/organization/api-docs.md) — self-serve tenant onboarding
- [`app/api/invitations/api-docs.md`](./invitations/api-docs.md) — invite a user (owner/admin only)
- [`app/api/invitations/[invitationId]/api-docs.md`](./invitations/[invitationId]/api-docs.md) — fetch / cancel invitation
- [`app/api/invitations/accept/api-docs.md`](./invitations/accept/api-docs.md) — accept a pending invitation
- [`app/api/sessions/switch-organization/api-docs.md`](./sessions/switch-organization/api-docs.md) — switch active org

### Tenancy
- [`app/api/organizations/api-docs.md`](./organizations/api-docs.md) — list / create orgs
- [`app/api/organizations/[organizationId]/api-docs.md`](./organizations/[organizationId]/api-docs.md) — org CRUD
- [`app/api/organizations/[organizationId]/branches/api-docs.md`](./organizations/[organizationId]/branches/api-docs.md) — branches nested under org
- [`app/api/branches/api-docs.md`](./branches/api-docs.md) — list branches (filter by org)
- [`app/api/branches/[branchId]/api-docs.md`](./branches/[branchId]/api-docs.md) — branch CRUD
- [`app/api/branches/[branchId]/floors/api-docs.md`](./branches/[branchId]/floors/api-docs.md) — floors under branch
- [`app/api/branches/[branchId]/tables/api-docs.md`](./branches/[branchId]/tables/api-docs.md) — tables under branch
- [`app/api/branches/[branchId]/hours/api-docs.md`](./branches/[branchId]/hours/api-docs.md) — branch hours
- [`app/api/branches/[branchId]/entry-points/api-docs.md`](./branches/[branchId]/entry-points/api-docs.md) — QR / NFC entry points
- [`app/api/branches/[branchId]/menus/api-docs.md`](./branches/[branchId]/menus/api-docs.md) — menus per branch
- [`app/api/floors/[floorId]/api-docs.md`](./floors/[floorId]/api-docs.md) — floor CRUD
- [`app/api/tables/[tableId]/api-docs.md`](./tables/[tableId]/api-docs.md) — table CRUD
- [`app/api/tables/[tableId]/sessions/api-docs.md`](./tables/[tableId]/sessions/api-docs.md) — table sessions

### Entry & Identity
- [`app/api/visitors/api-docs.md`](./visitors/api-docs.md) — create / fetch visitor
- [`app/api/visits/api-docs.md`](./visits/api-docs.md) — list / create visits
- [`app/api/visits/[visitId]/api-docs.md`](./visits/[visitId]/api-docs.md) — visit lifecycle
- [`app/api/entry-points/resolve/api-docs.md`](./entry-points/resolve/api-docs.md) — resolve QR/NFC token
- [`app/api/table-sessions/[sessionId]/api-docs.md`](./table-sessions/[sessionId]/api-docs.md) — session lifecycle

### Customers (CRM)
- [`app/api/customers/api-docs.md`](./customers/api-docs.md) — list / create customers
- [`app/api/customers/[customerId]/api-docs.md`](./customers/[customerId]/api-docs.md) — customer CRUD
- [`app/api/customers/[customerId]/contacts/api-docs.md`](./customers/[customerId]/contacts/api-docs.md) — contacts
- [`app/api/customers/[customerId]/preferences/api-docs.md`](./customers/[customerId]/preferences/api-docs.md) — preferences (upsert)
- [`app/api/customers/[customerId]/identity-links/api-docs.md`](./customers/[customerId]/identity-links/api-docs.md) — link visitor → customer

### Menu Catalog
- [`app/api/categories/api-docs.md`](./categories/api-docs.md) — _stub_; see nested
- [`app/api/categories/[categoryId]/api-docs.md`](./categories/[categoryId]/api-docs.md) — category CRUD
- [`app/api/menus/api-docs.md`](./menus/api-docs.md) — _stub_; see nested
- [`app/api/menus/[menuId]/categories/api-docs.md`](./menus/[menuId]/categories/api-docs.md) — categories per menu
- [`app/api/menu/api-docs.md`](./menu/api-docs.md) — _stub_; see nested
- [`app/api/menu/items/api-docs.md`](./menu/items/api-docs.md) — list / create items
- [`app/api/menu/items/[itemId]/api-docs.md`](./menu/items/[itemId]/api-docs.md) — item CRUD
- [`app/api/menu/items/[itemId]/availability/api-docs.md`](./menu/items/[itemId]/availability/api-docs.md) — availability toggle
- [`app/api/menu/items/[itemId]/prices/api-docs.md`](./menu/items/[itemId]/prices/api-docs.md) — per-channel prices
- [`app/api/menu/items/[itemId]/allergens/api-docs.md`](./menu/items/[itemId]/allergens/api-docs.md) — attach allergen
- [`app/api/menu/items/[itemId]/modifier-groups/api-docs.md`](./menu/items/[itemId]/modifier-groups/api-docs.md) — attach modifier group
- [`app/api/menu/allergens/api-docs.md`](./menu/allergens/api-docs.md) — allergen list / create
- [`app/api/menu/modifier-groups/api-docs.md`](./menu/modifier-groups/api-docs.md) — modifier group list / create

### Carts
- [`app/api/carts/api-docs.md`](./carts/api-docs.md) — list / create carts
- [`app/api/carts/[cartId]/api-docs.md`](./carts/[cartId]/api-docs.md) — cart with totals
- [`app/api/carts/[cartId]/items/api-docs.md`](./carts/[cartId]/items/api-docs.md) — list / add items
- [`app/api/carts/[cartId]/items/[itemId]/api-docs.md`](./carts/[cartId]/items/[itemId]/api-docs.md) — update / remove item

### Checkout & Orders
- [`app/api/checkout/api-docs.md`](./checkout/api-docs.md) — _stub_; see nested
- [`app/api/checkout/price/api-docs.md`](./checkout/price/api-docs.md) — server-priced preview
- [`app/api/checkout/submit/api-docs.md`](./checkout/submit/api-docs.md) — atomic order creation (idempotent)
- [`app/api/orders/api-docs.md`](./orders/api-docs.md) — list orders
- [`app/api/orders/[orderId]/api-docs.md`](./orders/[orderId]/api-docs.md) — full order DTO
- [`app/api/orders/[orderId]/items/api-docs.md`](./orders/[orderId]/items/api-docs.md) — order line items
- [`app/api/orders/[orderId]/transitions/api-docs.md`](./orders/[orderId]/transitions/api-docs.md) — state machine
- [`app/api/orders/[orderId]/payments/api-docs.md`](./orders/[orderId]/payments/api-docs.md) — payments

### Kitchen Display & Service Requests
- [`app/api/kds/api-docs.md`](./kds/api-docs.md) — kitchen queue
- [`app/api/service-requests/api-docs.md`](./service-requests/api-docs.md) — guest service requests
- [`app/api/service-requests/[requestId]/api-docs.md`](./service-requests/[requestId]/api-docs.md) — service-request lifecycle

### Offers & Loyalty
- [`app/api/offers/api-docs.md`](./offers/api-docs.md) — offers
- [`app/api/offers/[offerId]/api-docs.md`](./offers/[offerId]/api-docs.md) — offer CRUD
- [`app/api/offers/[offerId]/redemptions/api-docs.md`](./offers/[offerId]/redemptions/api-docs.md) — redemption log
- [`app/api/loyalty/api-docs.md`](./loyalty/api-docs.md) — _stub_; see nested
- [`app/api/loyalty/accounts/api-docs.md`](./loyalty/accounts/api-docs.md) — _stub_; see nested
- [`app/api/loyalty/accounts/[customerId]/api-docs.md`](./loyalty/accounts/[customerId]/api-docs.md) — auto-create account
- [`app/api/loyalty/ledger/api-docs.md`](./loyalty/ledger/api-docs.md) — _stub_; see nested
- [`app/api/loyalty/ledger/[customerId]/api-docs.md`](./loyalty/ledger/[customerId]/api-docs.md) — append-only ledger

### Inventory, Recipes & Procurement
- [`app/api/ingredients/api-docs.md`](./ingredients/api-docs.md) — ingredient CRUD
- [`app/api/ingredients/[ingredientId]/api-docs.md`](./ingredients/[ingredientId]/api-docs.md) — single ingredient
- [`app/api/ingredients/[ingredientId]/movements/api-docs.md`](./ingredients/[ingredientId]/movements/api-docs.md) — stock movements
- [`app/api/recipes/api-docs.md`](./recipes/api-docs.md) — recipe CRUD
- [`app/api/recipes/[recipeId]/api-docs.md`](./recipes/[recipeId]/api-docs.md) — single recipe
- [`app/api/suppliers/api-docs.md`](./suppliers/api-docs.md) — suppliers
- [`app/api/suppliers/[supplierId]/api-docs.md`](./suppliers/[supplierId]/api-docs.md) — single supplier
- [`app/api/purchase-orders/api-docs.md`](./purchase-orders/api-docs.md) — PO CRUD
- [`app/api/purchase-orders/[poId]/api-docs.md`](./purchase-orders/[poId]/api-docs.md) — single PO

### Finance
- [`app/api/finance/api-docs.md`](./finance/api-docs.md) — _stub_; see nested
- [`app/api/finance/sales/api-docs.md`](./finance/sales/api-docs.md) — sales summary
- [`app/api/finance/refunds/api-docs.md`](./finance/refunds/api-docs.md) — refunds
- [`app/api/finance/cash-drawers/api-docs.md`](./finance/cash-drawers/api-docs.md) — open cash drawers
- [`app/api/finance/cash-drawers/[drawerId]/api-docs.md`](./finance/cash-drawers/[drawerId]/api-docs.md) — _stub_; see nested
- [`app/api/finance/cash-drawers/[drawerId]/close/api-docs.md`](./finance/cash-drawers/[drawerId]/close/api-docs.md) — close drawer
- [`app/api/finance/expenses/api-docs.md`](./finance/expenses/api-docs.md) — expense CRUD

### Workforce
- [`app/api/roles/api-docs.md`](./roles/api-docs.md) — role CRUD
- [`app/api/employees/api-docs.md`](./employees/api-docs.md) — employee CRUD
- [`app/api/employees/[employeeId]/api-docs.md`](./employees/[employeeId]/api-docs.md) — single employee
- [`app/api/employees/[employeeId]/roles/api-docs.md`](./employees/[employeeId]/roles/api-docs.md) — role assignments
- [`app/api/employees/[employeeId]/shifts/api-docs.md`](./employees/[employeeId]/shifts/api-docs.md) — shift scheduling
- [`app/api/employees/[employeeId]/attendance/api-docs.md`](./employees/[employeeId]/attendance/api-docs.md) — clock-in/out