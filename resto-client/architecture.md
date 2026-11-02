# Architecture — Restaurant Management Platform

> **Repository snapshot:** `main` at `8d26a22` plus the in-progress manager dashboard work
> **Last verified:** `pnpm typecheck` ✅ · `pnpm test` ✅ (26/26) · `pnpm build` ✅ (Next.js 16.3.4 / Turbopack)
> **Maturity:** the multi-tenant SaaS foundation is real and server-authoritative; the restaurant operations layer is a UI-complete, client-mock prototype waiting for its domain backend.

---

## Table of contents

1. [Executive summary](#1-executive-summary)
2. [System context](#2-system-context)
3. [Technology stack](#3-technology-stack)
4. [Repository structure](#4-repository-structure)
5. [Request lifecycle: host → tenant → role → page](#5-request-lifecycle-host--tenant--role--page)
6. [Authentication, tenancy and authorization](#6-authentication-tenancy-and-authorization)
7. [Data architecture](#7-data-architecture)
8. [Frontend architecture and patterns](#8-frontend-architecture-and-patterns)
9. [Backend architecture and flows](#9-backend-architecture-and-flows)
10. [Cross-surface workflows](#10-cross-surface-workflows)
11. [Helper-function patterns](#11-helper-function-patterns)
12. [UI system and composition patterns](#12-ui-system-and-composition-patterns)
13. [Testing, quality gates and health](#13-testing-quality-gates-and-health)
14. [System design assessment](#14-system-design-assessment)
15. [Target production architecture](#15-target-production-architecture)
16. [Improvement suggestions](#16-improvement-suggestions)

---

## 1. Executive summary

This project is a **multi-tenant restaurant SaaS** with two products sharing one Next.js application:

1. **A guest storefront** served from a tenant subdomain. Guests browse a menu, manage a cart, check out for dine-in/pickup/delivery, track an order, earn loyalty stamps, and call a waiter.
2. **A staff workspace** split by role: `Admin`, `Manager`, `Waiter`, and `Kitchen`. Each role has its own route tree and dashboard shell, with guards enforced on the server.

The tenancy, authentication, role, subscription, and organization-provisioning layers are **real**: they use Better Auth, Prisma, PostgreSQL, server components, and server actions. The restaurant domain — orders, tables, kitchen tickets, payments, menu, inventory, customers — is **currently simulated in TypeScript modules in the browser**. The Prisma schema contains only the identity/tenancy/billing models (8 models); there are no `Order`, `Menu`, `Table`, or `Payment` tables.

That split is the single most important architectural fact in the repository:

```text
Real, persisted, server-authoritative:  User · Session · Account · Organization · Member · Invitation · Subscription
Simulated, in-browser, non-persistent:  Branch · Order · OrderItem · Table · TableSession · KdsTicket · MenuItem
                                        ServiceRequest · Payment · Customer · Employee · Offer · Inventory · Loyalty
```

A production deployment today would authenticate staff correctly and then show them demo data. The eventual domain backend should replace the mock layer without changing the view components; the current query-hook boundary is already shaped for that swap.

---

## 2. System context

```mermaid
flowchart LR
  Guest["Guest browser"]
  Staff["Staff browser"]
  DNS["Tenant subdomain<br/>acme.localhost:3000"]
  Proxy["proxy.ts<br/>host → tenant rewrite"]
  Next["Next.js App Router<br/>server components + actions"]
  Auth["Better Auth<br/>/api/auth/*"]
  DB[("PostgreSQL<br/>identity + tenancy")]
  Storefront["Guest storefront<br/>store-1 / store-7 / store-8"]
  Dash["Staff dashboards<br/>admin / manager / waiter / kitchen"]
  Mock["Browser mock domain<br/>TanStack Query + module stores"]

  Guest --> DNS
  Staff --> DNS
  DNS --> Proxy
  Proxy --> Next
  Next --> Auth
  Auth --> DB
  Next --> Storefront
  Next --> Dash
  Storefront --> Mock
  Dash --> Mock
```

### The two routing planes

| Plane | Host | Internal route | Purpose |
| --- | --- | --- | --- |
| Apex | `localhost:3000` or `example.com` | `app/(main)/*` | Marketing landing, apex sign-in, workspace creation |
| Tenant | `acme.localhost:3000` or `acme.example.com` | `app/tenant/[slug]/*` | Storefront, staff login/signup, all role dashboards |

`proxy.ts` makes the second plane work. It is Next.js 16's replacement for `middleware.ts` (the build output labels it “Proxy (Middleware)”).

### Core product surfaces

| Surface | URL on a tenant host | Route files |
| --- | --- | ---: |
| Tenant entry / store-1 demo | `/` | 1 |
| Store-7 storefront | `/store-7/*` | 14 page patterns + manifest/icon |
| Store-8 storefront | `/store-8/*` | 14 page patterns + manifest/icon |
| Admin workspace | `/admin/*` | 17 page patterns |
| Manager workspace | `/manager/*` | 13 page patterns |
| Waiter workspace | `/waiter/*` | 3 page patterns |
| Kitchen workspace | `/kitchen` | 1 placeholder page |
| Auth / status | `/login`, `/signup`, `/forbidden`, `/subscription-inactive` | 4 |
| Public API | `/api/auth/*`, `/api/workspaces` | 2 route handlers |

---

## 3. Technology stack

| Layer | Choice | Version | Role in this codebase |
| --- | --- | --- | --- |
| Framework | Next.js (App Router) | `16.3.4` | RSC pages/layouts, server actions, route handlers, `proxy.ts` |
| UI runtime | React | `19.2.8` | Client views, `useSyncExternalStore`, transitions |
| Language | TypeScript | `^5` | Strict mode, path alias `@/*` → repository root |
| Styling | Tailwind CSS | `^4` | CSS-first config in `app/globals.css` |
| Component kit | shadcn/ui (`radix-nova`) + Radix UI | `4.21.0` / `1.6.7` | Accessible primitives in `components/ui/*` |
| Icons | lucide-react | `^1.47.0` | Dashboard and storefront icons |
| Client data | TanStack Query | `^5.103.2` | Query cache, polling, invalidations |
| Auth | Better Auth | `^1.7.5` | Email/password, sessions, organizations, one-time tokens |
| ORM / DB | Prisma + PostgreSQL | `^6.19.3` | Identity/tenancy/billing persistence |
| Validation | Zod | `^4.6.5` | Workspace, signup, settings input |
| Toasts | sonner | `^2.0.8` | Action feedback |
| Charts | recharts | `^3.10.1` | Admin overview |
| Animation | GSAP + `@gsap/react` | `^3.15.0` | Store-1/2/3 marketing surfaces |
| QR | `qrcode.react` | `^4.2.0` | Store-1 and store-8 QR sheets |
| Dates | date-fns | `^4.4.0` | Store-8 checkout/tracking formatting |
| Tests | `node:test` + TypeScript compiler API | Node 20+ | Pure domain tests without React or a bundler |

### Tooling

- `pnpm` workspace file exists but declares no packages (`packages: []`); this is effectively a single-package repo.
- Alias: every `@/...` import resolves from the repository root.
- Prettier uses no semicolons, double quotes, 80 columns, Tailwind class sorting.
- ESLint extends `next/core-web-vitals` and `next/typescript`; the `react/` plugin rules are deliberately disabled because of an upstream ESLint compatibility issue.
- `postinstall` runs `prisma generate`.
- Scripts: `dev`, `build`, `start`, `lint`, `test`, `format`, `typecheck`, `db:generate`, `db:migrate`, `db:push`, `db:seed`, `db:studio`, `db:reset`.

---

## 4. Repository structure

```text
.
├── app/
│   ├── (main)/                      # Apex marketing + auth plane
│   │   ├── page.tsx                 # SaaS landing page
│   │   ├── sign-in/page.tsx         # Apex sign-in; hands off to tenant host
│   │   └── create-workspace/page.tsx# Plan picker + org/slug/account form
│   ├── api/
│   │   ├── auth/[...all]/route.ts   # Better Auth catch-all handler
│   │   └── workspaces/route.ts      # Transactional workspace provisioning
│   ├── tenant/[slug]/
│   │   ├── layout.tsx               # Validates tenant exists + active
│   │   ├── page.tsx                 # Tenant home, mounts store-1
│   │   ├── login/page.tsx           # Tenant sign-in + one-time-token verify
│   │   ├── signup/page.tsx          # Public staff signup (Waiter/Kitchen)
│   │   ├── signup/actions.ts        # Server action: user+account+member
│   │   ├── forbidden/page.tsx
│   │   ├── subscription-inactive/page.tsx
│   │   ├── admin/                   # Admin workspace (17 route files)
│   │   ├── manager/                 # Manager workspace (13 route files)
│   │   ├── waiter/                  # Waiter workspace (3 route files)
│   │   ├── kitchen/page.tsx         # Placeholder
│   │   ├── store-7/                 # Guest storefront variant A (14 routes)
│   │   └── store-8/                 # Guest storefront variant B (14 routes)
│   ├── layout.tsx                   # Root html/body + providers
│   ├── providers.tsx                # QueryClient, theme, tooltip, toaster
│   ├── globals.css                  # Tailwind 4 + Elera/store/waiter tokens
│   ├── global-error.tsx             # Catastrophic boundary (own html/body)
│   └── not-found.tsx
│
├── components/
│   ├── dashboard/                   # Cross-role primitives + admin shell
│   │   ├── dashboard-shell.tsx      # Admin shell wrapper
│   │   ├── elera-shell.tsx          # Elera visual language shell
│   │   ├── role-dashboard-shell.tsx # Lightweight shell for waiter/kitchen
│   │   ├── nav-config.tsx           # Admin navigation
│   │   ├── data-table.tsx           # Dependency-free table
│   │   ├── kpi-card.tsx, page-header.tsx, empty-state.tsx
│   │   ├── slide-over.tsx, confirm-dialog.tsx, status-pills.tsx
│   │   ├── age-timer.tsx, suspense-boundary.tsx, chart-card.tsx
│   │   └── queries/                 # Shared staff data hooks (11 files)
│   ├── manager/                     # Manager-only views (17 files)
│   │   ├── manager-shell.tsx
│   │   ├── nav-config.ts
│   │   ├── queries/manager.ts       # Manager composition layer
│   │   ├── overview/, orders/, kitchen/, floor/
│   │   ├── payments/, menu/, service/, operations/
│   ├── waiter/                      # Waiter floor + table workspace (19 files)
│   │   ├── waiter-shell.tsx
│   │   ├── floor-board.tsx, table-workspace.tsx, bill-panel.tsx
│   │   ├── menu-picker.tsx, place-order-dialog.tsx, payment-dialog.tsx
│   │   └── queries/                 # floor, ticket, requests, customers
│   ├── store-front-variants/
│   │   ├── store-1/                 # Mounted at tenant root (single-file demo)
│   │   ├── store-2..6/              # Unmounted single-file demos
│   │   ├── store-7/                 # Route-backed Swiggy-style storefront
│   │   └── store-8/                 # Route-backed premium/branded storefront
│   ├── storefront/queries/          # Catalog + placed-order hooks
│   ├── landing/                     # SaaS marketing page
│   ├── ui/                          # shadcn primitives (17 files)
│   └── old/docs/                    # Archived docs UI (not imported)
│
├── lib/
│   ├── api/
│   │   ├── client.ts                # Fetch envelope + ApiClientError + qkeys
│   │   ├── mutations.ts             # useApiMutation wrapper (currently unused)
│   │   └── server.ts                # In-process route-handler adapter (unused)
│   ├── manager/
│   │   ├── attention.ts             # Metrics, stage targets, attention queue
│   │   ├── payments.ts              # Balances + method mix
│   │   ├── kitchen.ts               # Station load derivation
│   │   ├── floor-ops.ts             # Blocks, cleaning, reassignment
│   │   ├── operations.ts            # Channel/ETA/notice controls
│   │   ├── eta.ts                   # Promised-time overrides
│   │   ├── events.ts                # Append-only manager activity log
│   │   ├── format.ts                # USD minor-unit + deterministic dates
│   │   └── use-now.ts               # Hydration-safe ticking clock
│   ├── mock-data/
│   │   ├── index.ts                 # Staff fixtures (orders, KDS, tables, …)
│   │   ├── waiter.ts                # Seating sessions + payment helpers
│   │   └── storefront.ts            # Guest catalog, offers, loyalty (BDT)
│   ├── storefront/
│   │   ├── state.ts                 # Persisted external stores (localStorage)
│   │   ├── pricing.ts               # Pure pricing/promo engine
│   │   ├── order-status.ts          # Time-based tracking simulation
│   │   ├── loyalty.ts, reorder.ts, brand.ts, locales.ts, format.ts
│   │   ├── storage.ts, types.ts, use-now.ts
│   ├── tenant/
│   │   ├── domain.ts                # Pure host/slug/URL helpers
│   │   └── server.ts                # Secure tenant/member/role resolution
│   ├── auth.ts                      # Better Auth server instance
│   ├── auth-client.ts               # Better Auth browser client
│   ├── auth-context.tsx             # useUser/useActiveOrg/useSignOut/useSwitchOrg
│   ├── auth-server.ts               # requireSession/requireOrg (currently unused)
│   ├── plans.ts                     # Plan catalogue + trial/subscription rules
│   ├── prisma.ts                    # HMR-safe Prisma singleton
│   ├── rbac.ts                      # Role constants + route/role mapping
│   └── utils.ts                     # cn() re-export
│
├── prisma/
│   ├── schema.prisma                # 8 auth/tenancy/billing models
│   └── seed.ts                      # Demo workspace + four role users
│
├── tests/
│   ├── manager-workflows.test.mjs
│   ├── waiter-workflows.test.mjs
│   └── storefront-workflows.test.mjs
│
├── scripts/                         # 17 ad-hoc DB/smoke scripts (mostly stale)
├── Plan/                            # Product blueprint (18 module docs)
├── manager-dashboard.md             # Manager route/feature plan
├── proxy.ts                         # Next 16 host rewrite + tenant header
├── prisma.config.ts                 # Prisma CLI config
├── next.config.ts                   # Image hosts, dev origin, indicators
├── components.json                  # shadcn config (radix-nova)
└── .env.example                     # DB/auth/root-domain contract
```

### Structural conventions

| Convention | Meaning |
| --- | --- |
| `app/**/page.tsx` is a thin server wrapper | Usually validates params and renders one client view |
| `app/**/layout.tsx` owns the security boundary | Session, tenant, membership, role, subscription |
| `components/*/**` are presentational/client | Views, shells, dialogs, tables, stores |
| `lib/*/**` is framework-free domain logic | Pure functions, mock stores, formatting, RBAC |
| `queries/*.ts` are the data-access seam | TanStack Query hooks; the only layer views import for data |
| `components/ui` is vendor-style primitives | shadcn components, no business logic |
| `(main)` is the apex plane | Public marketing/auth pages |
| `tenant/[slug]` is the tenant plane | Everything a restaurant sees or serves |

---

## 5. Request lifecycle: host → tenant → role → page

```mermaid
sequenceDiagram
  autonumber
  participant B as Browser
  participant P as proxy.ts
  participant T as Tenant layout
  participant R as Role layout
  participant S as Server page
  participant C as Client view
  participant Q as TanStack Query / mock stores

  B->>P: GET acme.localhost:3000/manager/orders
  P->>P: tenantSlugFromHost("acme.localhost:3000") → "acme"
  P->>P: overwrite x-tenant-slug (client copy never survives)
  P->>T: rewrite → /tenant/acme/manager/orders
  T->>T: getTenantBySlug("acme") → exists and active?
  T-->>B: 404 when missing/suspended/deleted
  T->>R: render manager layout
  R->>R: getSession + findUnique(org,user) + roles + subscription
  R-->>B: redirect /login | /forbidden | /subscription-inactive
  R->>S: render page
  S->>C: render client view
  C->>Q: useOrdersList / useManagerAttention / …
  Q-->>C: mock fixtures or cached server data
```

### Proxy rules (`proxy.ts`)

| Condition | Action |
| --- | --- |
| No tenant slug and path starts with `/tenant` | Hard 404 (the internal route tree is never exposed on the apex) |
| `/_next`, `/api`, or a static-file extension | Pass through, forwarding the rebuilt tenant header |
| Tenant host, any path | Rewrite to `/tenant/{slug}{pathname}` |
| Apex `/login` | Redirect to `/sign-in` |
| Apex `/register` or `/signup` | Redirect to `/create-workspace` |
| Apex root/other | Render the marketing plane |

`tenantSlugFromHost()` is deliberately strict:

- strips the port, lowercases;
- must end with `.{ROOT_DOMAIN}`;
- rejects the apex, `www`, nested subdomains, and unrelated hosts;
- unrelated hosts fall back to the apex marketing site.

### The security boundary

**`proxy.ts` does not authorize anything.** Its own comment says this explicitly. It only resolves the host and performs a rewrite. Every role layout and server action re-reads the session and membership from the database. The tenant header is security-relevant only as a hint; `getTenantSlug()` falls back to parsing `Host` for paths the proxy matcher skips.

### Role layout matrix

| Layout | Allowed roles | Subscription rule | Redirect target |
| --- | --- | --- | --- |
| `admin/layout.tsx` | `Admin` | Admin stays in even when lapsed (so billing can be fixed) | Member's own dashboard, else `/forbidden` |
| `manager/layout.tsx` | `Manager` or `Admin` | Non-admin needs an active/trialing subscription | `/forbidden` or `/subscription-inactive` |
| `waiter/layout.tsx` | `Waiter` or `Admin` | Same | Same |
| `kitchen/layout.tsx` | `Kitchen` or `Admin` | Same | Same |

---

## 6. Authentication, tenancy and authorization

### 6.1 Better Auth configuration (`lib/auth.ts`)

| Concern | Implementation |
| --- | --- |
| Adapter | Prisma adapter against the shared `prisma` singleton |
| Login method | Email + password; minimum 8 characters |
| Session | 7 days, refreshed once per day, 5-minute cookie cache |
| Cookie prefix | `rmp` |
| Organizations | Better Auth organization plugin enabled |
| Direct org creation | Disabled (`allowUserToCreateOrganization: false`) — only `/api/workspaces` may create tenants |
| Membership limits | 50 orgs per user, 200 members per org |
| Invitations | 7-day expiry; email sender is a console logger for now |
| App roles | Declared as `Member.roles` with `input: false` so auth endpoints cannot set them |
| Member activation | `afterAddMember` / `afterAcceptInvitation` set `isActive: true` |
| Cross-host handoff | `oneTimeToken` plugin, hashed, 3-minute lifetime |
| Cookie writes in RSC/actions | `nextCookies()` is last in the plugin list |
| Fail-closed secret | Startup throws when `BETTER_AUTH_SECRET` is missing or shorter than 32 chars |
| Production root domain | Startup throws when `NEXT_PUBLIC_ROOT_DOMAIN` is missing in production |

### 6.2 Workspace provisioning flow

```mermaid
sequenceDiagram
  autonumber
  participant B as Browser
  participant W as POST /api/workspaces
  participant BA as Better Auth
  participant DB as PostgreSQL
  participant T as Tenant host

  B->>W: name, slug, plan (+ optional email/password/name)
  W->>W: isAllowedOrigin + Zod validation
  W->>W: validateSlug + reserved words + DB uniqueness
  alt No session and credentials supplied
    W->>BA: signUpEmail({ email, password, name })
    BA-->>W: user id
  end
  W->>DB: $transaction
  Note over W,DB: Organization + Admin Member + 14-day trial Subscription
  W-->>B: { success: true, workspace: { id, name, slug } }
  B->>T: redirect https://{slug}.{ROOT_DOMAIN}/login
```

The transaction is the important part: a workspace can never exist without an Admin member and a subscription row. The API also translates Prisma `P2002` into a 409, so a race on the unique slug is handled.

### 6.3 Apex → tenant session handoff

Session cookies are **host-only**. A session set on `example.com` does not follow the browser to `acme.example.com`. The app solves this with a one-time token:

```mermaid
sequenceDiagram
  autonumber
  participant A as Apex sign-in
  participant BA as Better Auth
  participant T as Tenant /login?ott=…
  participant D as Tenant dashboard

  A->>BA: signIn.email(email, password)
  BA-->>A: apex session cookie
  A->>BA: organization.list()
  A->>BA: oneTimeToken.generate()
  A->>T: window.location = https://acme.example.com/login?ott=…&next=/admin
  T->>BA: oneTimeToken.verify({ token })
  BA-->>T: session cookie set on the tenant host
  T->>D: redirect safe next path (default /admin)
```

The tenant login page guards against React StrictMode double-effects with a `ref`, strips the token from the URL via `history.replaceState`, and only accepts same-origin relative paths through `safeNextPath()`.

### 6.4 Role model

`lib/rbac.ts` is the single source of truth:

```ts
Role = { Admin, Manager, Waiter, Kitchen }
Member.roles: RoleType[]   // a member can hold several roles
```

- `Member.role` mirrors the Better Auth organization role (`owner`, `admin`, `member`) so Better Auth's own organization endpoints keep the right semantics.
- `Member.roles` is the app-facing role set. It is never writable through auth endpoints.
- Admin is a superuser for the staff panels: Admin may enter Manager, Waiter, and Kitchen.
- Role route mapping is declared once in `ROLE_ROUTES`.
- `homePathFor(roles)` decides where a user lands after sign-in or after visiting a panel they cannot use.

### 6.5 Self-signup rules

The public tenant signup page only offers `Waiter` and `Kitchen`. `registerWorkspaceStaffAction` re-checks that allow-list on the server, so a crafted request cannot self-assign `Manager` or `Admin`.

It intentionally refuses to attach an **existing** account to a workspace from the public form, because the submitted email is unverified. Existing users must sign in and be added by an Admin.

### 6.6 Admin role changes

`app/tenant/[slug]/admin/roles/actions.ts` is the strongest example of a mutation boundary in the repo:

1. `requireRole(Role.Admin)` — outside the try/catch so `redirect()` control flow is not swallowed.
2. Normalize the requested roles against the canonical list.
3. Verify the target member belongs to the current tenant.
4. Prevent removing the last Admin.
5. Update `Member.roles` and mirror the Better Auth `role`.
6. Run in a **Serializable** transaction so two concurrent demotions cannot both pass the last-admin check.
7. Translate `P2034` (serialization conflict) into a retryable user-facing error.

---

## 7. Data architecture

### 7.1 Persisted data: identity, tenancy, billing

```mermaid
erDiagram
  User ||--o{ Session : has
  User ||--o{ Account : has
  User ||--o{ Member : joins
  User ||--o{ Invitation : sends
  User ||--o{ Organization : owns
  Organization ||--o{ Member : contains
  Organization ||--o{ Invitation : contains
  Organization ||--o{ Subscription : billed_by

  User {
    string id PK
    string email UK
    string name
    boolean emailVerified
    datetime createdAt
  }
  Organization {
    string id PK
    string name
    string slug UK
    string ownerId FK
    enum defaultCurrency
    string timezone
    enum status
    datetime deletedAt
  }
  Member {
    string id PK
    string organizationId FK
    string userId FK
    string role
    string roles
    boolean isActive
  }
  Subscription {
    string id PK
    string referenceId FK
    enum plan
    enum status
    datetime trialEnd
    datetime periodEnd
  }
```

| Model | Purpose | Notable constraints |
| --- | --- | --- |
| `User` | Better Auth identity | Unique email; owns organizations |
| `Session` | Auth sessions | Token unique; `activeOrganizationId` is a plain field |
| `Account` | Credential/OAuth accounts | Unique `(providerId, accountId)` |
| `Verification` | Reset/verification tokens | Indexed identifier |
| `Organization` | Tenant | Unique slug; `ownerId` restricted (never cascade-delete a tenant) |
| `Member` | Membership + app roles | Unique `(organizationId, userId)`; `roles RoleType[]`; `isActive` |
| `Invitation` | Pending invites | 7-day expiry from auth config |
| `Subscription` | SaaS plan/trial | One row per period; Stripe fields reserved |

Important details:

- `Organization.ownerId` uses `onDelete: Restrict`, so deleting a user cannot destroy the tenant, its other members, or its subscription.
- Money-bearing domain tables do not exist yet. All staff fixtures use **integer minor units** in USD; storefront fixtures use integer poisha in **BDT**.
- `prisma/` has **no `migrations/` directory**. The schema is currently applied with `prisma db push` / `db:seed`; there is no committed migration history.

### 7.2 Simulated data: the restaurant domain

| Module | Contents | Mutability |
| --- | --- | --- |
| `lib/mock-data/index.ts` | Branch, sales summary, orders, KDS tickets, ingredients, categories, menu items, customers, employees, tables, service requests, offers | Module-level objects/arrays; mutated in the browser |
| `lib/mock-data/waiter.ts` | Table sessions, paid/balance helpers, modifiers, dish images | Module-level array; reset on reload |
| `lib/mock-data/storefront.ts` | Restaurant profile, categories, ~30 menu items, offers, reviews, loyalty, addresses, notifications, past orders | Module-level; some mapped to localStorage |
| `components/dashboard/queries/*` | Staff reads/mutations over staff fixtures | TanStack Query hooks + direct mock mutation |
| `components/waiter/queries/ticket.ts` | Seating, ordering, serving, payment, clearing | Mutates orders + KDS + sessions together |
| `components/storefront/queries/orders.ts` | Guest placed orders | Module array + localStorage |
| `lib/manager/*` | Manager-only module stores (events, overrides, operations, ETA) | `useSyncExternalStore` + version counters |
| `lib/storefront/state.ts` | Cart, favourites, guest, table context, loyalty, locale, addresses, checkout draft | Custom localStorage-backed external store |

### 7.3 Who owns what

```mermaid
flowchart TB
  subgraph Staff["Staff mock domain (module memory)"]
    O["mockOrders"]
    K["mockKdsOrders"]
    T["mockTables"]
    S["mockTableSessions"]
    R["REQUESTS (service requests)"]
    M["menu / customers / employees / finance"]
  end

  subgraph Manager["Manager-only module state"]
    E["events (activity log)"]
    F["floor overrides + assignments"]
    P["operations: channels / ETA / notices"]
    X["order ETA overrides"]
  end

  subgraph Guest["Guest domain (browser)"]
    C["storefront catalog fixtures"]
    L["localStorage: storefront-*"]
    LO["placed orders"]
    LY["loyalty stamps"]
  end

  O <--> K
  O <--> S
  T <--> S
  R <--> O
  Manager --> E
  Manager --> F
  Manager --> P
  Manager --> X
  C --> LO
  LO --> L
  Guest -. "NO shared order bridge" .-> Staff
```

The dashed edge is the largest product gap. A storefront order placed in store-7/store-8 becomes a `StorefrontOrder` in localStorage; it **does not** become a `mockOrders` record, a table session, or a KDS ticket. The only bridge between guest and staff is “call waiter”, because both sides import the same `service-requests` module (same browser only).

### 7.4 Copy-on-read and structural sharing

Every mock query returns fresh copies of the mutable fixtures:

```ts
// components/dashboard/queries/service-requests.ts
return { items: items.map((request) => ({ ...request })), nextCursor: null }
```

The reason is React Query's structural sharing: if a refetch returns the exact same object references, React Query can decide nothing changed and skip notifying observers. Since the mock mutations mutate module objects in place, returning copies is what makes refetches visible to the UI. The same convention appears in orders, KDS, table sessions, storefront catalog, and placed orders.

### 7.5 In-memory lifecycle

| Store | Persistence | Scope | Reset |
| --- | --- | --- | --- |
| Staff orders/KDS/tables/requests | None | Browser JS realm | Reload |
| Manager events/overrides/operations/ETA | None | Browser JS realm | Reload |
| Storefront cart/favourites/guest/table/loyalty/addresses | `localStorage` | Browser origin | User clears storage |
| Storefront placed orders | `localStorage` | Browser origin | User clears storage |
| Auth/tenancy/subscription | PostgreSQL | Server | Durable |

Consequences:

- Two browser tabs do not see each other's staff mutations.
- A guest on a phone and a waiter on a tablet never share state.
- Reloading the waiter dashboard resets the floor.
- Storefront state survives reload but is still per-device, not per-account.

---

## 8. Frontend architecture and patterns

### 8.1 The four-layer view model

```mermaid
flowchart LR
  Route["Server route<br/>app/tenant/[slug]/…/page.tsx"] --> View["Client view<br/>components/…/**-view.tsx"]
  View --> Hook["Query hook<br/>components/…/queries/*.ts"]
  Hook --> Source["Data source<br/>mock fixtures / future API"]
  View --> Primitive["UI primitives<br/>dashboard/* + ui/*"]
```

Almost every manager page is exactly three lines:

```tsx
import { OrdersView } from "@/components/manager/orders/orders-view"

export default function ManagerOrdersPage() {
  return <OrdersView mode="live" />
}
```

That is deliberate. The route file is the server boundary; the view is client-only and owns filter, polling, and interaction state. The same pattern appears in storefront routes (`HomeView`, `CartView`, `CheckoutView`) and most admin routes.

### 8.2 State classes

| State type | Tool | Examples |
| --- | --- | --- |
| Server/cache state | TanStack Query | Orders list, KDS queue, menu, finance, customers |
| Cross-component module state | `useSyncExternalStore` + version counter | Manager events, floor overrides, operations controls, ETA |
| Persisted browser state | Custom `createStore` over `localStorage` | Cart, favourites, guest profile, table context, loyalty |
| URL state | `useSearchParams` / route params | Order detail id, table id, `?ref=` search, `?table=` dine-in context |
| Local component state | `useState` | Filters, dialogs, drafts, selected tabs |

### 8.3 Query-key factory

`qkeys` in `lib/api/client.ts` is the single source of truth for cache keys:

```ts
qkeys.orders.list(filter)  // ["app", "orders", "list", filter]
qkeys.orders.detail(id)    // ["app", "orders", "detail", id]
qkeys.kds.list(filter)     // ["app", "kds", "list", filter]
qkeys.manager.events(f)    // ["app", "manager", "events", f]
```

Every hook builds its key through the factory, which makes invalidation predictable:

```ts
qc.invalidateQueries({ queryKey: qkeys.orders.list() })
qc.invalidateQueries({ queryKey: qkeys.kds.list() })
qc.invalidateQueries({ queryKey: qkeys.serviceRequests.list() })
```

A partial key matches every cached variant, so invalidating `orders.list()` refreshes every filter permutation.

### 8.4 Polling policy

| Query | Interval | Why |
| --- | --- | --- |
| KDS queue | 5s | Kitchen ticket wall freshness |
| Service requests | 5s | Guest calls must appear quickly |
| Manager events | 10s | Activity log |
| Manager operations | 15s | Channel/ETA/notice controls |
| Finance / menu / offers / inventory | 30s | Operational summaries |
| Employees | 60s | Roster/attendance |
| Orders list | No automatic poll | Refreshed by mutations/invalidation |
| Storefront placed orders | 10s | Cross-page order history |
| Storefront order detail | 5s | Tracking page |
| Storefront catalog | `staleTime: Infinity` | Static demo fixtures |

The shared query key is what keeps this efficient: multiple mounted views calling `useServiceRequests()` share one cache entry and one polling loop.

### 8.5 Mutation pattern

Manager mutations compose a shared staff mutation and then append an audit event:

```ts
await transition.mutateAsync({ orderId, toStatus, reason })
recordManagerEvent({
  action: `order.${toStatus}`,
  entityType: "order",
  entityId: orderId,
  reference,
  reason: reason ?? null,
})
qc.invalidateQueries({ queryKey: qkeys.manager.events() })
```

Waiter mutations are more involved because they must keep three mock stores consistent:

```mermaid
flowchart LR
  Input["useAddOrderItems"] --> O["mockOrders<br/>append line + recompute totals"]
  O --> P["syncPaymentStatus<br/>paid / partially_paid / unpaid"]
  O --> S["syncServiceStatus<br/>derive order status from item states"]
  S --> K["mockKdsOrders<br/>mirror item status"]
  O --> I["invalidate orders, KDS, sessions,<br/>service requests, customers"]
```

---

## 9. Backend architecture and flows

### 9.1 What “backend” means in this repo

```mermaid
flowchart TB
  subgraph Server["Next.js server runtime"]
    SC["Server components<br/>layouts + pages"]
    SA["Server actions<br/>signup, roles, settings"]
    RH["Route handlers<br/>/api/auth/*, /api/workspaces"]
    PG["Prisma singleton<br/>lib/prisma.ts"]
  end

  Browser["Browser"] --> SC
  Browser --> SA
  Browser --> RH
  SC --> PG
  SA --> PG
  RH --> PG
  PG --> DB[("PostgreSQL")]
```

There is no separate backend service and no domain REST API. The current server-side surface is:

1. **Better Auth's catch-all handler** at `app/api/auth/[...all]/route.ts`.
2. **Workspace creation** at `app/api/workspaces/route.ts`.
3. **Server components** that read tenant/member/session/subscription data directly through Prisma.
4. **Server actions** for role management, organization settings, and public staff signup.

### 9.2 Route-handler flow

```mermaid
sequenceDiagram
  participant C as Client
  participant H as Route handler
  participant Z as Zod
  participant A as Auth / Prisma
  participant D as PostgreSQL

  C->>H: HTTP request
  H->>H: origin / method / tenant checks
  H->>Z: safeParse(body)
  Z-->>H: typed data or issues
  H->>A: auth.api.getSession or prisma.$transaction
  A->>D: SQL
  D-->>A: rows
  A-->>H: result
  H-->>C: { success, data } or { success:false, error }
```

`/api/workspaces` is the only hand-written domain-ish route. It returns a different shape from the shared envelope (`{ success, workspace }` and `{ message }` errors), which is a deliberate exception but an inconsistency worth normalizing.

### 9.3 Server-action flow

```ts
"use server"

export async function updateOrganizationAction(input: {...}) {
  // Outside try/catch: requireRole redirects by throwing.
  const ctx = await requireRole(Role.Admin)

  try {
    const parsed = updateOrgSchema.safeParse(input)
    if (!parsed.success) return { success: false, error: "..." }

    await prisma.organization.update({ where: { id: ctx.tenant.id }, data: parsed.data })
    revalidatePath("/admin/settings")
    return { success: true }
  } catch {
    return { success: false, error: "Failed to update organization" }
  }
}
```

Pattern rules that repeat across actions:

- Authenticate/authorize **before** parsing or mutating.
- Validate with Zod.
- Return a discriminated union (`{ success: true, data }` / `{ success: false, error }`).
- Never trust a client-supplied organization id.
- Use `revalidatePath` after mutations that server components read.
- Use serializable transactions for invariants that can race (last-admin protection).

### 9.4 Shared API helper layer (currently dormant)

`lib/api/client.ts`, `lib/api/mutations.ts`, and `lib/api/server.ts` define a complete HTTP client abstraction:

| Export | Purpose | Current usage |
| --- | --- | --- |
| `apiFetch` | Cookie-aware fetch, envelope unwrap, `ApiClientError` | Only used by `useApiMutation` |
| `api.get/post/patch/put/delete` | Convenience methods | Unused |
| `useApiMutation` | TanStack mutation + `useTransition` + invalidation | Unused |
| `serverGet/serverPost` | Call an in-process route handler from RSC | Unused |
| `qkeys` | Cache-key factory | Widely used by all query hooks |
| `extractErrorMessage` | Error message helper | Apparently unused |

The comments reference `app/api/_shared/envelope.ts`, but that folder no longer exists. This is a leftover from the removed REST era, not the active data path.

### 9.5 Historical context

Git history explains the current shape:

- Commit `7191b31` added a ~71-model Prisma schema and a full `/api/*` REST surface.
- Commit `7c3e54c` rewrote the schema as the Phase-1 tenancy layer and dropped the legacy domain models.
- Commit `29ad795` removed the legacy dashboard, REST API, and old storefront code.

The scripts under `scripts/smoke-*.mjs` still call endpoints such as `/api/health`, `/api/organizations`, `/api/branches`, and `/api/tables`. Those endpoints no longer exist. The scripts are archaeological, not runnable verification.

---

## 10. Cross-surface workflows

### 10.1 Guest storefront flow

```mermaid
sequenceDiagram
  autonumber
  participant G as Guest
  participant SF as store-7 / store-8
  participant LS as localStorage
  participant SR as Shared service-request module
  participant W as Waiter / manager view

  G->>SF: Open tenant home or /store-7 / /store-8
  SF->>SF: read catalog fixtures
  G->>SF: Add dish + variant + add-ons
  SF->>LS: persist storefront-cart
  G->>SF: Checkout (dine-in / pickup / delivery)
  SF->>SF: computeTotals (discount → tax → service → delivery)
  G->>SF: Place order
  SF->>LS: persist storefront-orders
  SF->>SF: simulate stage timeline from placedAt
  G->>SF: Call waiter
  SF->>SR: createServiceRequest(tableLabel, type)
  SR-->>W: 5s polling in the same browser realm
```

Key properties:

- Cart/pricing is pure and testable (`lib/storefront/pricing.ts`).
- Placed orders snapshot line names, modifiers, prices, and totals; later catalog changes do not rewrite history.
- Tracking is **time-based**, not event-based: seven stages advance on a compressed 150-second timeline.
- “Call waiter” is the only cross-surface write, and only within one browser.

### 10.2 Waiter order lifecycle

```mermaid
flowchart LR
  A["available"] -->|seat table| B["seated<br/>draft order created"]
  B -->|add dishes| C["draft"]
  C -->|place order| D["submitted<br/>KDS ticket created"]
  D -->|KDS accept| E["accepted"]
  E -->|KDS start| F["preparing"]
  F -->|KDS ready| G["ready"]
  G -->|serve ready dishes| H["served"]
  H -->|partial/full payment| I["partially_paid / paid"]
  I -->|clear table when served + balance 0| J["completed<br/>session removed"]
```

The mock enforces several useful invariants:

- Draft orders can be edited; sent orders cannot.
- Adding to an in-flight order sends only the new lines to the KDS and recalculates the balance.
- Payment does not imply service completion; service does not imply payment.
- A table can be cleared only when the order is closed or served with a zero balance.
- Clearing a table completes its open guest calls and removes the KDS ticket.

### 10.3 Kitchen flow

```mermaid
sequenceDiagram
  participant W as Waiter
  participant K as KDS / Kitchen
  participant Q as React Query
  participant M as Manager / Floor

  W->>Q: place order / add lines
  Q->>K: mockKdsOrders gains ticket
  K->>Q: accept → preparing → ready
  Q->>M: orders/KDS/floor refetch or invalidate
  M->>M: derive late tickets, station load, ready-to-run
```

The admin KDS is a real interactive ticket wall over the mock queue. The manager kitchen page is intentionally **read-only oversight**: managers see load, age, and backlog but do not mark dishes prepared or served.

### 10.4 Manager oversight flow

```mermaid
flowchart LR
  subgraph Shared["Shared staff hooks"]
    O["useOrdersList"]
    R["useServiceRequests"]
    F["useFloorOverview"]
    K["useKdsQueue"]
    S["useSalesSummary"]
  end

  subgraph Derivations["Pure manager logic"]
    A["attention.ts<br/>metrics + queue"]
    P["payments.ts<br/>balances + mix"]
    ST["kitchen.ts<br/>station load"]
    FO["floor-ops.ts<br/>overrides"]
  end

  subgraph Views["Manager views"]
    OV["Overview"]
    OR["Orders"]
    FL["Floor"]
    KI["Kitchen"]
    PA["Payments"]
    SR["Guest calls"]
    OP["Operations"]
  end

  O --> A
  R --> A
  F --> A
  O --> P
  S --> P
  K --> ST
  F --> FO
  A --> OV
  A --> OR
  FO --> FL
  ST --> KI
  P --> PA
  R --> SR
  O --> OP
```

Manager writes always do two things: mutate the underlying shared mock store, then append to the manager activity log. This gives the Operations → Activity log a real audit trail for the demo.

### 10.5 Admin flow

| Area | Data source | Server or client |
| --- | --- | --- |
| Overview | `mockBranch`, `mockSalesSummary`, `mockOrders`, `mockKdsOrders`, `mockIngredients` passed from a server page | Server shell + client view |
| Orders/KDS/Menu/Finance/Inventory/Employees/Customers/Offers/Service requests | Mock query hooks | Client |
| Roles | Prisma `Member` + `User` | Server page + server action |
| Settings → organization | Prisma `Organization` | Server page + server action |
| Tables/Reports | Placeholder pages explaining the missing endpoints | Server |
| KDS | Mock queue + order transitions | Client |

### 10.6 Data synchronization boundaries

| Boundary | Works? | Mechanism |
| --- | --- | --- |
| Waiter → KDS in same browser | ✅ | Both mutate `mockOrders`/`mockKdsOrders` |
| Waiter → manager in same browser | ✅ | Shared query hooks + invalidation |
| Storefront → waiter/manager | ❌ | Separate stores; only “call waiter” bridges |
| Browser tab A → tab B | ❌ | Module memory is per realm |
| Phone guest → tablet staff | ❌ | No server domain state |
| Reload → same state | ❌ staff / ✅ guest cart/orders | Module memory vs localStorage |
| Staff across devices | ❌ | No real-time backend |

---

## 11. Helper-function patterns

This repo uses a small set of repeatable helper patterns. They are the best part of the codebase to preserve when the backend arrives.

### 11.1 Pure derivation modules (`lib/manager/*`)

Manager intelligence is deliberately pure and React-free, which is why it is directly unit-testable:

| File | Key functions | Responsibility |
| --- | --- | --- |
| `attention.ts` | `orderAgeMinutes`, `isOrderLate`, `balanceOf`, `computeManagerMetrics`, `buildAttentionQueue` | Define stage targets, metrics, and the prioritized action queue |
| `payments.ts` | `outstandingOrders`, `paymentOverview`, `methodLabel` | Separate collections from balances |
| `kitchen.ts` | `stationLoad` | Group open items by station, track oldest/ready counts |
| `floor-ops.ts` | `blockTable`, `unblockTable`, `requestCleaning`, `completeCleaning`, `reassignTable`, `withManagerOverride` | Table overrides + audit events |
| `operations.ts` | `setChannelOpen`, `setEtaOverride`, `addNotice`, `removeNotice` | Service controls + audit events |
| `eta.ts` | `setOrderEta`, `getOrderEta` | Promised-time overrides + audit events |
| `events.ts` | `recordManagerEvent`, `listManagerEvents` | Append-only in-session audit log |
| `format.ts` | `usd`, `usdCompact`, `formatBusinessDate`, `formatClock` | Deterministic display formatting |

Example of the style:

```ts
export function balanceOf(order: ManagerOrderLike): number {
  if (order.status === "cancelled" || order.status === "rejected") return 0
  return Math.max(0, order.total - paidAmountOf(order))
}
```

Small, named, composable functions; no hidden I/O; no React imports.

### 11.2 Pricing pipeline (`lib/storefront/pricing.ts`)

The pricing engine is a chain of pure functions:

```text
effectiveBasePrice(item)
  → unitPriceFor(item, variantId, addonIds)
    → lineTotal(line)
      → cartSubtotal(lines)
        → discountForOffer(subtotal, offer)
          → computeTotals({ lines, mode, offer, config })
```

Invariants enforced in one place:

- discounts never exceed subtotal;
- percentage discounts respect `maxDiscountMinor`;
- an offer below its minimum produces zero discount;
- tax is calculated on the post-discount subtotal;
- delivery is free only for delivery mode above the threshold;
- money stays in integer minor units throughout.

### 11.3 External-store factory (`lib/storefront/state.ts`)

`createStore<T>(key, initial)` builds a persisted store with a tiny API:

```ts
type Store<T> = {
  get: () => T
  set: (next: T | ((prev: T) => T)) => void
  useStore: () => T
  hydrate: () => void
}
```

Design details worth keeping:

- `useSyncExternalStore` gives React-safe subscriptions without a dependency.
- The server snapshot equals the initial state, so SSR markup and the first client render agree.
- `hydrate()` reads localStorage lazily on first subscription, not during render.
- Legacy `store7-*` keys are migrated once to `storefront-*`.
- Object merges preserve new default fields when an older persisted shape is loaded.
- Functional `set` updates make rapid cart taps safe.

### 11.4 Versioned module store (`lib/manager/*`)

Manager-only state uses a second, simpler pattern:

```ts
const listeners = new Set<() => void>()
let version = 0

function emit() {
  version += 1
  for (const listener of listeners) listener()
}

export function subscribeFloorOps(listener: () => void) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export function floorOpsVersion() {
  return version
}
```

Consumers call `useSyncExternalStore(subscribe, version)` and then read the map in a `useMemo` that depends on the version. This solves the classic problem of “a mutable map changed but React has no new object reference to detect it.”

### 11.5 Query-hook wrapper pattern

Every read hook follows the same shape:

```ts
export function useX(filter = {}) {
  return useQuery({
    queryKey: qkeys.domain.list(filter),
    queryFn: async (): Promise<XList> => {
      let items = [...source]
      // filter
      // copy
      return { items, nextCursor: null }
    },
    enabled: true,
    refetchInterval: 5_000,
  })
}
```

Every write hook follows:

```ts
export function useXMutation() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (vars) => { /* mutate source, return DTO */ },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: qkeys.domain.list() })
    },
  })
}
```

This is the seam to replace with real HTTP calls later. Views never call `fetch`; they call hooks.

### 11.6 Mutation orchestration (`components/waiter/queries/ticket.ts`)

The waiter ticket module is the most stateful helper in the repo. Its functions are ordered by lifecycle:

| Hook | Effect |
| --- | --- |
| `useSeatTable` | Create draft order + table session |
| `useStartOrder` | Create draft order for an already-seated table |
| `useAddOrderItems` | Edit draft, or send new lines straight to KDS; recompute totals |
| `useUpdateTicketLine` | Draft-only quantity changes |
| `usePlaceOrder` | Fire draft to KDS; optionally capture guest/customer |
| `useSetOrderCustomer` | Link/clear customer after placement |
| `useMarkDishReady` | Manual kitchen simulation |
| `useMarkServed` | Serve one or all ready dishes |
| `useMarkPaid` | Partial/full payment; validates amount and table ownership |
| `useClearTable` | Enforce served + zero balance; complete calls; remove KDS/session |

The internal helpers are the important pattern:

```ts
function syncPaymentStatus(order) {
  const paid = paidAmountFor(order)
  order.paymentStatus =
    paid >= order.total && order.total > 0
      ? "paid"
      : paid > 0
        ? "partially_paid"
        : "unpaid"
}

function syncServiceStatus(order) {
  const pending = (order.items ?? []).filter((it) => it.status !== "served")
  order.status =
    pending.length === 0 ? "served"
    : pending.some((it) => it.status === "submitted") ? "submitted"
    : pending.some((it) => it.status === "accepted") ? "accepted"
    : pending.some((it) => it.status === "preparing") ? "preparing"
    : "ready"
}
```

### 11.7 Defensive copies and immutable snapshots

The storefront order placement copies every line and add-on name:

```ts
function copyOrder(order: StorefrontOrder): StorefrontOrder {
  return {
    ...order,
    customer: order.customer ? { ...order.customer } : undefined,
    lines: order.lines.map((line) => ({
      ...line,
      addonNames: [...line.addonNames],
    })),
  }
}
```

This protects React Query observers and ensures a placed order remains a historical snapshot even if the catalog mutates.

### 11.8 Hydration-safe clocks

Two clock helpers exist:

- `lib/manager/use-now.ts` starts as `null`, updates after a `requestAnimationFrame`, then on an interval. Components render skeletons until `now` exists.
- `components/dashboard/age-timer.tsx` does the same and formats “now / 12m / 1h 4m”.

Why: reading `Date.now()` during render would produce different server and client markup. Starting with `null` keeps hydration deterministic.

### 11.9 Validation helpers

| Helper | Location | Purpose |
| --- | --- | --- |
| `validateSlug` | `lib/tenant/domain.ts` | 3–40 chars, lowercase/number/dash, reserved words |
| `slugify` | `lib/tenant/domain.ts` | Normalize a restaurant name to a slug |
| `tenantSlugFromHost` | `lib/tenant/domain.ts` | Strict host parsing |
| `safeNextPath` | `lib/tenant/domain.ts` | Prevent open redirects |
| `isAllowedOrigin` | `lib/tenant/domain.ts` | Origin check for auth/workspace routes |
| `normalizeHexColor` | `lib/storefront/brand.ts` | Only valid hex reaches CSS |
| `brandForegroundFor` | `lib/storefront/brand.ts` | Contrast-aware text on brand surfaces |
| `normalizeRoles` | `lib/rbac.ts` | Drop unknown/duplicate roles, keep canonical order |

### 11.10 Test-fixture loader

The tests do not use Vitest/Jest. They transpile the real TypeScript modules with the TypeScript compiler and run them in a VM:

```js
const code = ts.transpileModule(fs.readFileSync(file, "utf8"), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
}).outputText

vm.runInThisContext("(function(require,module,exports){" + code + "\n})", {
  filename: file,
})(requireMock, module, module.exports)
```

`requireMock` maps `react`, `@tanstack/react-query`, and `@/…` imports to tiny stubs or the real source. That is how the tests exercise real pricing, mock mutations, and loyalty logic without a React renderer or a bundler.

---

## 12. UI system and composition patterns

### 12.1 Design language

The staff dashboards use **Elera Soft**:

- near-white canvas, white cards, mint primary, pastel chart accents;
- `rounded-2xl` cards, soft borders, system UI font;
- compact 11–14px type scale;
- tinted status pills rather than saturated fills.

Tokens live in `app/globals.css` and are exposed to Tailwind 4 via `@theme inline`.

### 12.2 Scoped themes

| Scope class | Applied where | Effect |
| --- | --- | --- |
| default (`:root`) | Admin, manager, landing | Mint Elera palette |
| `.waiter-scope` | `WaiterShell` | Swiggy orange, darker ink, mobile-first |
| `.store-scope` | Store-7 shell + portaled sheets | Store-7 orange customer theme |
| `.store8-scope` | Store-8 shell + portaled sheets | Light, premium, tenant `--brand` color |

Tenant brand color is validated server-side (`resolveBrandColor`) and injected as a CSS custom property. Store-8 also computes a readable foreground via relative luminance.

### 12.3 Shells

| Shell | Used by | Notes |
| --- | --- | --- |
| `EleraShell` | Manager (via `ManagerShell`), admin (via `DashboardShell`) | Sidebar, grouped nav, collapsible mobile drawer, top bar, account menu |
| `DashboardShell` | Admin | Elera shell + admin nav + org/user menu |
| `ManagerShell` | Manager | Elera shell + manager nav + role switcher |
| `RoleDashboardShell` | Waiter, kitchen | Simpler header with role switcher and sign-out |
| `StoreShell` | Store-7 | Customer header, cart bar, bottom nav, call waiter, table bootstrap |
| `Store8Shell` | Store-8 | Premium header, sticky cart, bottom nav, call waiter |

### 12.4 Shared primitives

| Primitive | Purpose |
| --- | --- |
| `PageHeader` | Title/subtitle/actions with bottom rule |
| `KpiCard` / `KpiSkeleton` | Metric tile with tone and hint |
| `DataTable` | Typed columns, optional sort, row click, empty/loading states |
| `SlideOver` | Right-side detail Sheet with header/body/footer |
| `ConfirmDialog` | Destructive confirmation |
| `ReasonDialog` | Reason-gated action dialog used by manager flows |
| `EmptyState` | Icon/title/description/action |
| `OrderStatusPill` / `PaymentStatusPill` | Centralized status labels/tones |
| `AgeTimer` | Hydration-safe age display with warning thresholds |
| `SuspenseBoundary` | Error boundary + Suspense for isolated panels |
| `EleraCard` / `EleraPill` / `TileIcon` | Visual building blocks |

### 12.5 Page states

Pages consistently implement:

- loading skeleton,
- empty state,
- error banner/state,
- filtered no-results state,
- disabled/pending action state,
- direct-link detail state,
- missing-record state.

Manager pages also label mock limitations explicitly (“Mock live data · nothing persists across reloads yet”). That honesty is a strength.

---

## 13. Testing, quality gates and health

### 13.1 Commands and current results

| Command | Result | Coverage |
| --- | --- | --- |
| `pnpm typecheck` | ✅ | Whole repo, strict TypeScript |
| `pnpm test` | ✅ 26/26 | Pure domain logic, mock mutations, pricing/loyalty |
| `pnpm build` | ✅ | All routes compile; Next 16/Turbopack |
| `pnpm lint` | Not run here | ESLint config has `react/` rules disabled |

### 13.2 Test coverage map

| Test file | What it exercises |
| --- | --- |
| `manager-workflows.test.mjs` | Stage targets, metrics, attention ranking, balances/method mix, floor overrides, operations, station load, ETA audit |
| `waiter-workflows.test.mjs` | Adding to paid orders, serving subsets, partial/full payment, invalid payment amounts, clearing rules, immutable refetch snapshots |
| `storefront-workflows.test.mjs` | Variant/add-on pricing, tax/delivery thresholds, promo caps/minimums, status timeline, order placement, reorder, loyalty reservations, brand colors, legacy storage migration |

### 13.3 What is not tested

- React component rendering, accessibility, or visual regressions.
- Auth flows, session handoff, role guards, or subscription gating.
- Any route handler or server action.
- Prisma schema/migrations or database isolation.
- Cross-tab/cross-device synchronization (because it does not exist).
- `next build` runtime behavior against a real database.

### 13.4 Observable health issues

- `pnpm lint` is weakened by the disabled `react/` plugin rule set.
- The `scripts/smoke-*.mjs` files target a removed REST API.
- `package.json` still names the project `next-app`.
- There is no CI workflow, no test threshold, and no deployment configuration in the repo.

---

## 14. System design assessment

### 14.1 Strengths

1. **Clean tenant boundary.** Host parsing, header rebuilding, tenant validation, membership checks, and role checks are layered and explicit.
2. **Real server-side authorization.** Role layouts and server actions re-read the database; client-side visibility is not treated as authorization.
3. **Strong domain seams.** Views depend on query hooks; query hooks depend on fixtures; pure logic lives in `lib`. Swapping fixtures for HTTP is localized.
4. **Pure-function core.** Pricing, loyalty, attention, payments, kitchen load, and formatting are testable without React.
5. **Consistent visual system.** Elera primitives and scoped themes keep four staff panels and two storefronts coherent.
6. **Thoughtful edge cases.** Last-admin protection, serializable transactions, one-time-token handoff, slug validation, legacy localStorage migration, partial payments, and table-clearing invariants are all handled.
7. **Honest UI copy.** Mock limitations are surfaced instead of pretending data is durable.

### 14.2 Structural weaknesses

| Weakness | Evidence | Impact |
| --- | --- | --- |
| **Split-brain domain** | Storefront orders live in localStorage; staff orders live in `mockOrders` | A guest order never reaches the kitchen or manager |
| **No domain persistence** | Prisma has 8 auth/tenancy models; no `Order`, `Table`, `Payment` | Nothing survives reload or syncs across devices |
| **Mock-only operations** | `lib/mock-data/*`, `components/*/queries/*` | Demo cannot satisfy real operational acceptance |
| **Currency mismatch** | Staff: USD, 8.25% tax, 10% service; storefront: BDT, 5% tax, 0% service | Combined totals are meaningless |
| **Guard duplication** | Manager/waiter/kitchen/admin layouts repeat session+member+role+subscription code | Drift risk; one missed check is a security bug |
| **Dormant API layer** | `lib/api/client.ts`, `mutations.ts`, `server.ts`, `auth-server.ts` | Dead code implies endpoints that do not exist |
| **Stale scripts** | `scripts/smoke-*.mjs` call removed `/api/*` routes | Misleading onboarding and false confidence |
| **No migrations** | `prisma/` has only schema + seed | Schema changes are not reproducible in production |
| **No capability layer** | Role-only gate; no per-action permissions or limits | Manager refunds/voids/overrides cannot be safely constrained |
| **No real-time** | Polling + module memory | Staff views stale across devices; no event stream |
| **Actor identity gap** | `recordManagerEvent` defaults actor to `"Manager"` | Audit log cannot identify the real user |
| **Dead surfaces** | store-2..6 unmounted; `components/old/docs`; empty `design.md/` | Confusing repo navigation and bundle noise |
| **Email verification bypass** | Public tenant signup sets `emailVerified: true` with no verification; demo seed does the same | Unverified emails can create staff accounts |
| **No rate limiting** | `/api/workspaces`, tenant signup, auth endpoints | Abuse and enumeration risk |
| **No error/loading segments** | Only `global-error.tsx` and admin `loading.tsx` files | Manager/storefront failures are less graceful |
| **Org switching semantics** | `useSwitchOrg` setActive + refresh; apex picks `orgs[0]` | Multi-org users lack a real chooser; host does not change |

### 14.3 Architectural assessment

The codebase is best described as **a production-grade tenancy shell wrapped around a high-fidelity operational prototype**. The shell is ready to keep. The prototype is ready to demo, but not to operate a restaurant. The next milestone is not “more manager pages”; it is **one server-authoritative vertical slice**:

```text
guest storefront order
  → server-priced order
  → kitchen ticket
  → waiter serve
  → payment
  → table close
  → manager visibility
  → durable audit trail
```

Every additional mock-only screen increases the distance between the demo and the real system.

---

## 15. Target production architecture

```mermaid
flowchart LR
  subgraph Clients["Clients"]
    Guest["Guest PWA<br/>store-7 / store-8"]
    Staff["Staff dashboards<br/>admin / manager / waiter"]
    KDS["Kitchen display"]
  end

  Edge["Edge proxy<br/>host + tenant resolution"]
  BFF["Next.js server<br/>RSC · server actions · BFF routes"]

  subgraph Domain["Modular monolith domain"]
    Identity["Identity & tenancy"]
    Catalog["Catalog & pricing"]
    Ordering["Orders & checkout"]
    Fulfill["Kitchen & fulfillment"]
    Floor["Tables & sessions"]
    Pay["Payments & finance"]
    Stock["Inventory & recipes"]
    Work["Workforce & shifts"]
    CRM["Customers & loyalty"]
    Report["Reporting & audit"]
  end

  PG[("PostgreSQL<br/>source of truth")]
  Redis[("Redis<br/>cache · rate limits · presence")]
  Outbox[("Outbox / event bus")]
  PayProvider["Payment provider"]
  Email["Email / push provider"]

  Guest --> Edge
  Staff --> Edge
  KDS --> Edge
  Edge --> BFF
  BFF --> Identity
  BFF --> Catalog
  BFF --> Ordering
  BFF --> Fulfill
  BFF --> Floor
  BFF --> Pay
  BFF --> Stock
  BFF --> Work
  BFF --> CRM
  BFF --> Report

  Identity --> PG
  Catalog --> PG
  Ordering --> PG
  Fulfill --> PG
  Floor --> PG
  Pay --> PG
  Stock --> PG
  Work --> PG
  CRM --> PG
  Report --> PG

  Domain --> Outbox
  Outbox --> Redis
  Pay --> PayProvider
  Identity --> Email
```

### Design principles for the target

1. **One operational truth.** Storefront, waiter, kitchen, manager, and reports read the same order/session/payment records by the same IDs.
2. **Server authority.** Price, availability, discounts, totals, transitions, permissions, and table identity are validated server-side.
3. **Capability-based authorization.** Roles grant capabilities; approval limits constrain refunds, voids, discounts, transfers, and stock adjustments.
4. **Append-only audit.** Every transition records actor, source, entity, previous/new state, reason, timestamp, and correlation/idempotency data.
5. **Event-driven projections.** Durable state is authoritative; events accelerate displays, notifications, and analytics.
6. **Idempotency everywhere money moves.** Payment, refund, closeout, and order submission require idempotency keys.
7. **Branch-scoped configuration.** Currency, tax, service charge, timezone, business-day cutoff, and channel availability are branch configuration, not constants.
8. **Tenant isolation in every query.** Every read/write includes organization (and later branch) scope, including counts, exports, and search.
9. **Migrations and CI from day one.** Schema changes are committed; typecheck/test/build run on every push.
10. **Observability by default.** Structured logs, request ids, audit events, queue depth, and freshness indicators.

### Suggested module boundaries

| Module | Owns | First deliverable |
| --- | --- | --- |
| Identity/tenancy | Users, sessions, orgs, members, invitations, subscriptions | Existing code; add capabilities + email verification |
| Catalog/pricing | Menus, categories, items, variants, modifiers, availability, prices | Server menu + availability |
| Ordering | Carts, orders, order items, transitions, idempotency | Server-priced checkout |
| Fulfillment | KDS tickets, station routing, item states | Real kitchen queue |
| Floor | Tables, sessions, assignments, transfers | Durable seating |
| Payments/finance | Payments, refunds, drawers, closeouts, business days | Payment records + balances |
| Inventory | Ingredients, recipes, movements, suppliers | Stock/linked availability |
| Workforce | Employees, roles, shifts, attendance | Roster + assignments |
| CRM/loyalty | Customers, identities, consent, loyalty ledger | Guest profile + stamps |
| Reporting/audit | Metrics, exports, audit log | Daily summary + audit view |

---

## 16. Improvement suggestions

Prioritized by risk and dependency. The first section is what prevents the demo from becoming a dead end.

### 16.1 P0 — before calling the system production-ready

#### 1. Persist the restaurant domain

Add the domain models back to Prisma (orders, order items, tables, sessions, kitchen tickets, payments, service requests, menu, customers) and commit `prisma/migrations/`. Start with the smallest vertical slice rather than all 70 models:

```text
Organization → Branch → Table → TableSession → Order → OrderItem → Payment
                                          ↘ KdsTicket → ServiceRequest
```

- Replace `lib/mock-data/*` reads with repository/service functions.
- Keep the existing query-hook signatures so views do not change.
- Add a `resetDemoData`/seed path for local development.
- Use integer minor units everywhere and one branch currency.

**Definition of done:** a reload, a second browser, and a second device all see the same order and table state.

#### 2. Unify storefront and staff orders

- A storefront checkout must create a server order with the same `order_id` the manager/waiter/KDS read.
- Replace the localStorage `placedOrders` store with a server order history.
- Replace the time-based tracking simulation with server order events.
- Link `Call waiter` to the same `service_request_id` the staff queue reads.
- Keep guest anonymity: use an anonymous visitor id until the guest chooses to identify.

**Definition of done:** a guest order appears once in manager Orders and the kitchen queue, and its status changes propagate to the guest tracking page.

#### 3. Centralize authorization and add capabilities

- Use `requireRole()` (already in `lib/tenant/server.ts`) in all four role layouts instead of duplicating the guard.
- Add a capability layer (`orders.view`, `orders.transition`, `payments.refund`, `floor.transfer`, `menu.availability.override`, `audit.view`, etc.).
- Enforce capabilities server-side for every mutation, not only at layout level.
- Add approval limits for refunds, voids, discounts, and stock adjustments.

**Definition of done:** an unauthorized action fails with a typed 403 even if the UI is bypassed.

#### 4. Normalize money and branch configuration

- Remove hardcoded `usd()` from manager views and hardcoded `৳` from storefront views.
- Read currency, tax, service charge, and rounding from the branch/organization.
- Choose one demo currency; if BDT is the target, migrate staff fixtures from USD.
- Add tests that combine storefront and staff totals and assert one currency.

#### 5. Remove dead and misleading code

Delete or wire:

- `lib/api/client.ts` (`apiFetch`, `api.*`, `extractErrorMessage`), `lib/api/mutations.ts`, `lib/api/server.ts` — or restore the REST endpoints they target.
- `lib/auth-server.ts` — or use `requireSession`/`requireOrg` in the apex.
- `scripts/smoke-*.mjs`, `scripts/check-*.mjs` — or rewrite them against the current API.
- `components/old/docs` — archived, not imported.
- `components/store-front-variants/store-2..6` — unmounted demos.
- Empty `design.md/` directory.

Also rename `package.json` from `next-app` to the real product name, and write a real README.

#### 6. Harden identity flows

- Do not set `emailVerified: true` in the public tenant signup action without verification; require verification for workspace owners as well.
- Add rate limiting and bot protection to `/api/workspaces`, tenant signup, and auth endpoints.
- Give multi-org users a real organization chooser; do not silently use `orgs[0]`.
- Make `useSwitchOrg` navigate to the target tenant host, not just `setActive` + refresh.
- Add a CSRF/origin test matrix for server actions.

#### 7. Add CI and release gates

- GitHub Actions: `pnpm install --frozen-lockfile`, `pnpm typecheck`, `pnpm test`, `pnpm build`, `pnpm lint`.
- Add `prisma migrate deploy` to deployment.
- Add a staging environment with a seeded tenant.
- Add a smoke test that signs in, creates a workspace, and opens each role panel.

### 16.2 P1 — reliability, correctness and developer experience

#### 8. Replace module-global stores with server state

The manager events/overrides/operations/ETA and waiter ticket stores are module singletons. Once the backend exists:

- persist events to an `AuditLog` / `ManagerEvent` table;
- persist floor overrides and ETA changes to the order/table records;
- derive live views from server queries;
- keep `useSyncExternalStore` only for genuinely local UI state.

At minimum, add a `resetMockStores()` helper for tests and HMR, and scope every store by tenant.

#### 9. Persist audit events with real actor identity

- Pass the session user into `recordManagerEvent` instead of defaulting to `"Manager"`.
- Record actor id, actor type, source (web/waiter/kitchen/system), before/after values, and correlation id.
- Make the log append-only and queryable by entity, actor, time, and action.
- Do the same for waiter/kitchen transitions, not just manager actions.

#### 10. Define a real-time strategy

- Short term: polling with `If-None-Match`/cursor and stale indicators.
- Medium term: SSE per tenant/branch for order, KDS, request, and table events.
- Long term: WebSocket/pub-sub if bidirectional presence is needed.
- Always reconcile missed events with a cursor; never treat the socket as the source of truth.

#### 11. Restore a typed API contract

If HTTP endpoints return, restore the removed `_shared` layer:

- `{ success, data } | { success:false, error:{ code, message, details? } }`
- `withApi()` error normalization
- Zod body/query/param parsing
- `withTenant()` context guard
- pagination/cursor helpers
- idempotency key handling

Then make `apiFetch`, `useApiMutation`, and `serverGet/serverPost` real again, or remove them.

#### 12. Add error and loading boundaries per surface

- `app/tenant/[slug]/manager/error.tsx` + `loading.tsx`
- `app/tenant/[slug]/waiter/error.tsx` + `loading.tsx`
- `app/tenant/[slug]/store-7/error.tsx` + `loading.tsx`
- `app/tenant/[slug]/store-8/error.tsx` + `loading.tsx`
- A route-level `not-found.tsx` that keeps the dashboard shell.

#### 13. Expand testing

| Layer | Suggested tool |
| --- | --- |
| Pure domain | Existing `node:test` (keep) |
| React components/hooks | Vitest + Testing Library |
| Server actions / route handlers | Integration tests with a test database |
| Auth/tenant isolation | Playwright against two subdomains |
| Visual regressions | Playwright screenshots for manager/storefront |
| Accessibility | axe + manual keyboard pass |

Add tests for: role guards, subscription gates, last-admin protection, one-time-token handoff, tenant isolation, partial payments, and order state transitions.

#### 14. Add observability

- Structured server logs with request id, tenant id, user id, route.
- Metrics for order latency, KDS backlog, request response time, payment failures.
- Error tracking with tenant context (redact PII).
- Freshness indicators in the UI (“updated 12s ago”, “reconnecting”).

#### 15. Scope query keys by tenant

`qkeys` currently starts with `["app", ...]`. Include the organization/branch id:

```ts
qkeys.orders.list(orgId, filter)
```

This prevents cache bleed if the same browser switches tenants, and makes invalidation tenant-safe. `useSwitchOrg` already clears the client cache; server-side caching should follow the same rule.

#### 16. Performance and bundle hygiene

- Measure the store-1 / store-2 / store-3 GSAP bundle and lazy-load non-critical marketing sections.
- Remove unused dependencies (`@tanstack/react-table`, `next-themes`, possibly `shadcn` from runtime dependencies).
- Split large single-file variants (store-1 is ~1,500 lines) into sections.
- Add image sizing/`sizes` attributes; use `next/image` where appropriate.
- Set a polling budget: avoid many independent 5s queries on one screen.

#### 17. Accessibility and i18n

- Ensure every icon-only button has an accessible name.
- Verify pastel status pills meet contrast requirements in both themes.
- Add `aria-live` announcements for new guest calls and order state changes.
- Make the search field functional or remove the fake `⌘K` affordance.
- The storefront has an English/Bengali dictionary; expand it only with a real i18n strategy (locale-aware dates, numbers, and content).

### 16.3 P2 — product expansion

#### 18. Billing and plan enforcement

- Wire Stripe (or a local provider) through Better Auth's Stripe plugin.
- Add webhook handling, plan upgrades/downgrades, grace periods, and seat limits.
- Enforce plan limits server-side (staff seats, branches, features), not only in the UI.

#### 19. Multi-branch support

- Add `Branch` to the domain schema and every operational query.
- Add a branch selector scoped to the tenant; never a cross-tenant portfolio.
- Make business day, timezone, currency, tax, and channel availability branch configuration.

#### 20. Complete the operational modules

Follow `Plan/all/*` for the remaining scope:

- reservations and waitlist;
- kitchen stations and station-level tickets;
- refunds, voids, cash drawers, closeouts;
- team shifts and attendance;
- stock movements, waste, replenishment, recipes;
- guest feedback and service recovery;
- reports and exports.

Do not ship empty pages; gate each module behind its phase and capability.

#### 21. PWA, offline and notifications

- Store-7/8 already have tenant-aware manifests and icons. Extend this to:
  - service worker caching for the menu;
  - offline cart;
  - push notifications for order status;
  - install prompts and safe-area handling.

#### 22. Menu and pricing governance

- Separate draft/published menu versions.
- Add price schedules per channel (dine-in, pickup, delivery).
- Add tax categories and rounding rules.
- Snapshot ordered prices and modifiers on every order line.
- Add a real availability service that all storefronts and waiter ordering read.

### 16.4 Quick wins (low effort, high clarity)

1. Rename `package.json` from `next-app`; add description, repository, and license.
2. Replace the template README with setup, env, seed, and demo-account instructions.
3. Use `requireRole` in all role layouts; delete the duplicated guards.
4. Add `app/tenant/[slug]/manager/loading.tsx` and `error.tsx`.
5. Add `aria-label` to icon-only controls and replace the read-only dashboard search with a real command palette or remove it.
6. Delete the empty `design.md/` directory and `components/old/docs`.
7. Add a `tests/README.md` that explains the VM-based test harness.
8. Add a `docs/adr/` folder with ADRs for tenancy, auth, mock strategy, and backend restoration.
9. Add an `.env.test` / test database recipe.
10. Add a `pnpm db:seed` section to the README with the four demo accounts and password.

### 16.5 Recommended execution order

```mermaid
flowchart LR
  A["1. ADRs + domain model"] --> B["2. Prisma migrations + repositories"]
  B --> C["3. Capability-based authorization"]
  C --> D["4. Order vertical slice<br/>storefront → kitchen → waiter → payment → manager"]
  D --> E["5. Audit events + real actor identity"]
  E --> F["6. Real-time projections"]
  F --> G["7. Component/API/e2e tests + CI"]
  G --> H["8. Billing + multi-branch"]
  H --> I["9. Remaining operational modules"]
```

**Definition of done for the first vertical slice:**

- A guest can open a tenant storefront, add items, and place a server-priced order.
- The order appears exactly once in the manager live queue and the kitchen display.
- The kitchen can advance item/ticket state.
- The waiter can serve, take a partial payment, and clear the table.
- The guest tracking page reflects the server state.
- Every transition is auditable with the real actor.
- A reload and a second device show the same state.
- Typecheck, unit tests, integration tests, and the production build pass in CI.

---

### Final note

The repository already contains the hard parts of a multi-tenant SaaS: host-based tenant routing, Better Auth organizations, session handoff across subdomains, role gates, subscription gating, and a coherent design system. The highest-leverage next step is **not more UI**. It is making one operational workflow durable and shared across guest, kitchen, waiter, and manager. Once that slice is real, the existing manager/waiter/storefront surfaces become a strong product rather than a convincing demo.
