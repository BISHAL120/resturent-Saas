# Manager dashboard route plan

Date: 2026-10-06 (revised against the implemented SaaS)  
Status: Planning only; manager pages are not implemented by this document.

Revision note: this plan was aligned to the SaaS as implemented (Admin/Manager/Waiter/Kitchen role gates, client-mock domain data, no Branch model yet, no capability layer) and to the `Plan/all/18-delivery-roadmap.md` stages. Changes: single-branch and dine-in-first assumptions made explicit; "Incidents" replaced by an exception queue derived from existing order/service-request events; reservations, team/shifts, stock, cash drawer, closeouts and advanced reports re-phased to the product's Stage 4; scheduled/pickup/delivery moved to the final phase; platform dependencies (domain persistence, real-time, audit, capabilities) called out as gates before any phase.

## 1. Purpose and scope

The manager dashboard is the operational control room for **one restaurant**. It answers: What needs attention now? Are orders moving? Which tables need service? Who is working? What is unavailable? Do today's payments and shift closeouts reconcile?

The manager supervises service and resolves operational exceptions. The waiter remains responsible for table service; the kitchen remains responsible for preparation. The manager sees their shared records and can take permitted corrective actions without creating a second set of orders or tables.

This is not the admin/owner dashboard. Exclude subscription billing, restaurant ownership, global tenant administration, role/permission configuration, payroll and salary records, bank credentials, payment-provider configuration, tax configuration, supplier contracts, full accounting and profit-and-loss reports. Master menu pricing, recipes, and brand settings remain with their authorized owner/admin workflows. Manager refunds, voids, discounts, and stock adjustments must follow configured limits.

The MVP is single-branch; when multi-branch lands (Stage 5), use an authorized branch filter inside this restaurant. Do not introduce a cross-restaurant portfolio selector. Every record and metric must retain restaurant and branch scope regardless of when that filtering becomes user-facing.

### Platform reality the plan must respect

- **Role model as implemented:** `Admin`, `Manager`, `Waiter`, `Kitchen` (`lib/rbac.ts`, `RoleType` enum). There is no role hierarchy and no capability layer; each panel is gated by explicit role checks, and `/manager` admits `Admin or Manager` with a subscription check for non-Admins. Vocabulary mapping: code **Waiter** = the plan's "server/cashier"; code **Manager** = the plan's floor/branch-manager family; code **Admin** = owner/admin. This plan targets the single `Manager` role.
- **Capabilities are a prerequisite:** the "delegated capabilities" and "approval limits" language in this plan assumes a permission system (Plan/all/13 examples: `orders.view`, `orders.transition`, `orders.void`, `payments.refund`, `finance.costs.view`, `menu.publish`, `customers.export`, `employees.manage`, `audit.view`) that does not exist yet. Until it does, manager access is all-or-nothing at the role gate. Section 8 lists the capabilities this plan depends on.
- **Single branch first:** the initial release supports one organization and one branch while keeping branch IDs in the model (Plan/README.md). Do not build a branch portfolio selector; show branch as scope context only. Multi-branch comparison is a Stage 5 concern and is out of scope here.
- **Dine-in first:** dine-in is the first ordering mode; pickup, delivery, reservations and multi-branch controls are staged (Plan/README.md; Plan/all/18). Manager support for scheduled/pickup/delivery orders belongs to the final phase, not Phase 1.
- **Manager/Admin boundary:** Admin reaches every panel; Manager reaches `/manager`, `/waiter` and `/kitchen` only when holding those roles. Role/permission administration, organization settings, integrations, cost/profit figures and financial period close stay Admin/owner-side.
- **Operations UX target:** desktop-first with tablet support for floor and kitchen use (Plan/all/01) — not the guest mobile-first target. Small screens collapse the sidebar but are not the primary manager surface.

## 2. Review of the existing customer and waiter flows

This is a source-level functional review to inform the route plan, not a browser-tested security audit.

### Storefront 7 and storefront 8

Both variants have **14 page route patterns**: home, menu, category, food detail, search, cart, checkout, order history, order tracking/detail, offers, profile, addresses, favorites, and loyalty/rewards. Storefront 7 names its loyalty route `/store-7/loyalty`; storefront 8 uses `/store-8/rewards`. Icon and manifest handlers are infrastructure, not pages.

| Existing capability | Manager implication |
| --- | --- |
| Menu browsing, search, categories, variants, add-ons, notes, and dietary information | Monitor the same catalog, temporary availability, kitchen routing, and exact ordered options. |
| Dine-in, pickup, and delivery checkout | One order queue with channel filters; retain table, pickup, or delivery context. |
| Scheduled checkout | Show upcoming demand and release times. Currently storefront 7 supports scheduled pickup and delivery; storefront 8 exposes scheduled pickup. |
| Cash, card, and online payment choices | Show intended method separately from confirmed collection. Selecting a method is not proof of payment. |
| Order history, reorder, and tracking | Use consistent order references and fulfillment events across customer and staff views. |
| Guest calls for water, bills, assistance, and cutlery | Monitor ownership, waiting time, acknowledgement, completion, and escalation. |
| Offers, rewards, reviews, and guest profile | Monitor approved promotions, redemptions, feedback, and service recovery within restaurant scope. |

Storefront 7 uses a Swiggy-style service flow; storefront 8 presents the same broad customer functionality with tenant branding and a different layout. They are **two UI variants**, not separate restaurants or separate manager modules.

Important current integration limits:

- Storefront order placement uses its own client/local-storage mock order store. It does not currently create the waiter's `mockOrders`, table sessions, or kitchen tickets.
- Storefront tracking advances through elapsed-time simulation. Manager and kitchen events are not yet its authoritative source.
- Guest-call UI imports the shared staff service-request module, but module memory does not provide synchronization between separate guest and staff browsers/devices.
- Storefront table labels come from client context; a label alone does not establish a verified table/session relationship.
- Storefront fixtures use taka pricing and a 5% tax example; staff fixtures use USD and an 8.25% tax example. These must be normalized before presenting combined totals.
- Favorites, addresses, rewards, and other customer fixtures are demo state, not evidence of a durable customer account or loyalty ledger.

Reviewed sources: [storefront 7 routes](app/tenant/[slug]/store-7), [storefront 8 routes](app/tenant/[slug]/store-8), [shared storefront order queries](components/storefront/queries/orders.ts), [tracking simulation](lib/storefront/order-status.ts), [storefront fixtures](lib/mock-data/storefront.ts), and the call-waiter components in both variants.

### Waiter dashboard

The waiter has **three page route patterns** and **two navigation destinations**:

| Route | Existing purpose | Manager requirement |
| --- | --- | --- |
| `/waiter` | Floor overview, zones, table status, guest counts, balances, ready food, and outstanding calls | Restaurant-wide floor visibility, waiter assignments, aging, and exceptions. |
| `/waiter/requests` | Guest-call queue and service handling | Monitor overdue/unassigned calls and escalate complaints. |
| `/waiter/table/[tableId]` | Seat guests, create an order, customize items, submit to kitchen, serve ready items, collect partial/full payments, and clear a table | Inspect the same table/session/order, approve exceptions, reassign service, and reconcile payment state. |

The waiter mock mutations synchronize staff orders, kitchen tickets, and table sessions within the client session. Reloads reset the mutable floor state. The current session model links one order to a table session; the manager design should support multiple orders per session, including orders placed by guests. Guest identity is optional and should remain optional for walk-ins.

Reviewed sources: [waiter shell](components/waiter/waiter-shell.tsx), [floor queries](components/waiter/queries/floor.ts), [ticket mutations](components/waiter/queries/ticket.ts), [table workspace](components/waiter/table-workspace.tsx), [bill panel](components/waiter/bill-panel.tsx), and [waiter fixtures](lib/mock-data/waiter.ts).

### Existing manager entry point

`app/tenant/[slug]/manager/page.tsx` is currently a placeholder. Its layout already checks session, active tenant membership, role, and subscription conditions. Retain that server boundary and apply record-level scope and action permissions when adding functionality. A permitted page visit alone must not authorize every manager action.

### Platform gaps that gate this plan

These are prerequisites owned by the platform, not manager-dashboard work:

- **Storefront → staff integration:** store-7/store-8 orders never become staff orders, table sessions or kitchen tickets; they live in client-local stores. Manager Orders, Floor and Guest service are only coherent once the Stage 1–2 guest → order → kitchen → waiter vertical slice is real (Plan/all/18 Stage 1–2 gates).
- **Durable domain data:** orders, sessions, payments, requests and menu are client mocks today; nothing survives reload or syncs across devices. A mock demo may validate layout and flow, but it cannot satisfy the acceptance checks in section 10; label its limits explicitly.
- **Real-time discipline:** durable state is authoritative and events accelerate display; clients reconnect with cursors and reconcile missed changes (Plan/all/06/09/10). Manager queues inherit the same stale/reconnecting rules.
- **Audit/event store:** every transition must record actor, source, timestamp, reason, previous/new state, and correlation/idempotency data (Plan/all/06). No event store exists yet, so the Operations/activity-log section depends on it.
- **Capability layer:** role arrays only today; per-action permissions and approval limits (Plan/all/13) must exist for refunds, voids, overrides and exports.
- **Kitchen data depth:** the existing KDS is Admin-only (`/admin/kds`), works at order level, and has mismatched station vocabularies; per-station load views need station-level ticket data that does not exist yet.
- **Waiter workspace limits:** no table transfer/merge, no split bills, one customer per order. Manager floor supervision must not assume capabilities the waiter app does not have.
- **Money configuration:** staff fixtures use USD/8.25% while storefront fixtures use BDT/5%. Normalize to one branch currency/tax configuration (integer minor units) before presenting combined totals.

## 3. Recommended route counts

Use **12 top-level sidebar sections**, with **21 child destinations**. Each section also has its own landing page, giving **33 sidebar-accessible pages**. Add **12 contextual detail patterns** opened from records, for **45 unique page route patterns** in the complete plan.

Dynamic patterns count once, regardless of how many records exist. Filters, tabs, drawers, dialogs, layouts, and API handlers do not add page routes.

| Sidebar section | Landing pages | Child pages | Detail patterns | Total |
| --- | ---: | ---: | ---: | ---: |
| Overview | 1 | 0 | 0 | 1 |
| Orders | 1 | 2 | 1 | 4 |
| Kitchen | 1 | 1 | 1 | 3 |
| Floor | 1 | 2 | 3 | 6 |
| Guest service | 1 | 1 | 1 | 3 |
| Payments | 1 | 3 | 2 | 6 |
| Menu | 1 | 2 | 1 | 4 |
| Team | 1 | 2 | 1 | 4 |
| Stock | 1 | 3 | 1 | 5 |
| Guests | 1 | 1 | 1 | 3 |
| Reports | 1 | 3 | 0 | 4 |
| Operations | 1 | 1 | 0 | 2 |
| **Total** | **12** | **21** | **12** | **45** |

Public URLs below use `/manager`. Under the existing tenant routing, their App Router files belong under `app/tenant/[slug]/manager/`. For example, `/manager/orders/[orderId]` corresponds to `app/tenant/[slug]/manager/orders/[orderId]/page.tsx`. The restaurant host resolves the tenant; links must preserve that host and use its established public route convention.

## 4. Sidebar structure

Group navigation by work type. Group titles are labels, not routes. A section label opens its landing page; its expansion control reveals child destinations. Detail pages highlight their parent section and show breadcrumbs.

```text
SERVICE
  Overview
  Orders                  (landing: Live orders)
    Order history
    Scheduled orders
  Kitchen                 (landing: Kitchen overview)
    Stations
  Floor                   (landing: Live floor)
    Reservations & waitlist
    Table sessions
  Guest service           (landing: Guest calls)
    Exceptions

CONTROL
  Payments                (landing: Payments & balances)
    Refunds & voids
    Cash drawer
    Shift closeouts
  Menu                    (landing: Menu monitor)
    Availability
    Offers & rewards
  Team                    (landing: On duty)
    Shifts
    Attendance
  Stock                   (landing: Stock overview)
    Stock movements
    Waste
    Replenishment requests

INSIGHT
  Guests                  (landing: Guest directory)
    Feedback
  Reports                 (landing: Daily summary)
    Sales
    Service
    Stock usage
  Operations              (landing: Service controls)
    Activity log
```

Keep groups collapsible and show count badges only for actionable exceptions, such as unacknowledged calls or refund requests awaiting approval. The header contains restaurant/branch context, business date, current shift, search, alerts, and freshness status. Alerts open a drawer linking to the relevant record; they do not need another sidebar route.

## 5. Route-by-route purpose and features

“Landing” and “Child” appear in navigation. “Detail” is contextual. Phase numbers refer to the delivery sequence in section 10.

### 5.1 Overview — 1 route

| Route | Type | Purpose and features | Phase |
| --- | --- | --- | ---: |
| `/manager` | Landing | Immediate operating picture: active orders, late tickets, ready items awaiting service, occupied tables, overdue calls, outstanding balances, and on-duty coverage. Prioritized attention queue with links to source records; current-shift sales and collections shown separately. | 1 |

Keep this page focused on action. Large historical charts belong in Reports. Each KPI must expose its definition, scope, freshness, and a filtered destination.

### 5.2 Orders — 4 routes

| Route | Type | Purpose and features | Phase |
| --- | --- | --- | ---: |
| `/manager/orders` | Landing | Live orders across storefront 7, storefront 8, and waiter entry. Phase 1 covers dine-in orders; pickup/delivery channel filters activate in Phase 4 when those modes land (Stage 5). Filter by channel, source, status, age, table, and payment state. Show acceptance, kitchen progress, ready/handover queues, assigned staff, and ETA breaches. | 1 |
| `/manager/orders/history` | Child | Find completed, cancelled, and rejected orders by reference, date, guest, table, and channel. View outcomes, reasons, totals, and payment reconciliation; permission-controlled export. | 1 |
| `/manager/orders/scheduled` | Child | Deferred: pickup/delivery scheduling is a Stage 5 capability and the storefront scheduling UI is currently mock-only. When it lands: upcoming commitments, promised time, preparation start, capacity conflicts, and release-to-kitchen state; flag changes requiring guest communication. | 4 |
| `/manager/orders/[orderId]` | Detail | Full order workspace: item options/notes, station progress, table/session or fulfillment context, guest contact when permitted, totals, confirmed payments, timeline, and linked calls. Permit reasoned ETA updates, cancellation/void requests, reassignment, and audited exception handling according to policy. | 1 |

Pickup handover and delivery coordination, when they land in Phase 4, are channel tabs on Live orders. Do not add a separate delivery module unless an actual courier-dispatch integration becomes part of the product. Do not infer delivery completion from kitchen readiness.

### 5.3 Kitchen — 3 routes

| Route | Type | Purpose and features | Phase |
| --- | --- | --- | ---: |
| `/manager/kitchen` | Landing | Monitor ticket age, backlog, item readiness, bottlenecks, delayed dishes, and ready food awaiting collection. Show station load and explain which orders breach their target. | 1 |
| `/manager/kitchen/stations` | Child | Compare station queues, assigned staff, active workload, blocked items, and service capacity. Allow operational assignment or escalation within permissions. | 3 |
| `/manager/kitchen/stations/[stationId]` | Detail | Inspect one station's items, timing, blockers, and linked orders. Record delay reasons, route permitted reassignments, and view its current coverage. | 3 |

Reuse kitchen records and item events. Manager oversight should not silently mark dishes prepared or served; exceptional corrections require an explicit action and reason. Decision required: the existing KDS is Admin-only (`/admin/kds`) with order-level transitions — either share that surface with Manager or reuse its components inside `/manager/kitchen`; per-station load additionally depends on station-level ticket data that does not exist yet.

### 5.4 Floor — 6 routes

| Route | Type | Purpose and features | Phase |
| --- | --- | --- | ---: |
| `/manager/floor` | Landing | Live zone/table map with capacity, guest count, session age, assigned waiter, outstanding calls, ready food, and balance. Distinguish available, reserved, occupied, bill requested, cleaning, and blocked states. | 1 |
| `/manager/floor/reservations` | Child | Today/upcoming reservations and walk-in waitlist tabs. Record party size, arrival window, contact, table allocation, late/no-show status, and estimated wait. Create/edit through dialogs. Depends on the reservation/capacity model (Stage 4); storefronts do not expose reservations yet. | 3 |
| `/manager/floor/sessions` | Child | Active and closed seating sessions, occupancy duration, waiter handovers, associated orders, unpaid balances, and turnaround exceptions. | 3 |
| `/manager/floor/tables/[tableId]` | Detail | Supervise a table's current session, orders, guests, bills, and calls. Seat or reassign staff, transfer a session with capacity checks, block a table with a reason, and track cleaning before reopening. | 1 |
| `/manager/floor/reservations/[reservationId]` | Detail | Reservation details, changes, arrival/seating/no-show history, linked session, and service notes. Cancel or reschedule with a recorded reason. | 3 |
| `/manager/floor/sessions/[sessionId]` | Detail | Stable session history across table transfers: all linked orders/payments, guest count, assignments, request history, close checks, and turnover timestamps. | 3 |

Clearing a table must not erase its history. Close only when its linked orders and balances satisfy the configured policy; cleaning is a separate step. Table identity and session identity must be separate from display labels.

### 5.5 Guest service — 3 routes

| Route | Type | Purpose and features | Phase |
| --- | --- | --- | ---: |
| `/manager/service-requests` | Landing | Guest calls by type, table/session, age, owner, and lifecycle. Assign, acknowledge, complete, or escalate; highlight overdue/unassigned requests and record completion notes. | 1 |
| `/manager/service-requests/exceptions` | Child | Exception queue derived from existing order and service-request events: payment mismatch, overdue prep, rejected/cancelled orders, failed integration, repeated or unresolved calls. Filter by severity, owner, due time, and resolution; link originating calls/orders. | 2 |
| `/manager/service-requests/exceptions/[exceptionId]` | Detail | Exception timeline, evidence/notes with access controls, responsible staff, recovery actions, related refunds, resolution, and follow-up tasks. | 2 |

Routine request actions use rows or drawers. "Exceptions" is not a new domain entity: it derives from the exception queue and service-request escalation defined in Plan/all/06 — a first-class incident record with severity/evidence would require a new domain decision and is not assumed here. A persistent exception gets its own page because it can span multiple interactions and shifts.

### 5.6 Payments — 6 routes

| Route | Type | Purpose and features | Phase |
| --- | --- | --- | ---: |
| `/manager/payments` | Landing | Confirmed collections, outstanding/partial balances, failed or pending payment attempts, method breakdown, and mismatch alerts. Link to orders and payment records; distinguish intended method from actual collection. | 1 |
| `/manager/payments/refunds` | Child | Refund and void requests, eligibility, reason, original transaction, amount, approval status, and execution result. Approve only within granted limits; show escalation for larger amounts. | 2 |
| `/manager/payments/cash-drawer` | Child | Opening float, cash sales, cash refunds, authorized paid-in/paid-out movements, expected balance, counted balance, and variance. Filter by drawer and shift; require reasons for adjustments. Part of the Stage 4 finance depth (Plan/all/12); not a Phase 1–2 surface. | 3 |
| `/manager/payments/closeouts` | Child | Shift/day operational closeouts, unreconciled payments, open-table blockers, drawer variance, handover notes, and submission/review status. | 3 |
| `/manager/payments/[paymentId]` | Detail | Payment allocation, linked order/session, collection evidence, status history, refund links, and reconciliation notes. Mask sensitive details; never expose raw card data. | 2 |
| `/manager/payments/closeouts/[closeoutId]` | Detail | Closeout snapshot, cash reconciliation, exceptions, approvals, and handover. Submitted snapshots retain history; corrections create a traceable revision rather than overwriting evidence. | 3 |

This is operational settlement, not owner accounting or financial-period administration. Online payment success must come from the trusted provider/backend integration in a future production phase. Show operational totals only; cost and profit figures stay hidden by default (Plan/all/12: sensitive amounts can be hidden in general operational dashboards).

### 5.7 Menu — 4 routes

| Route | Type | Purpose and features | Phase |
| --- | --- | --- | ---: |
| `/manager/menu` | Landing | Inspect the restaurant catalog, variants/add-ons, station mapping, channel visibility, price/tax display, and availability. Highlight inconsistencies affecting orders. | 1 |
| `/manager/menu/availability` | Child | Temporarily mark items or options sold out, restore availability, set a reason and expiry, and monitor stock-linked warnings. Changes must affect both storefront variants and waiter selection. | 1 |
| `/manager/menu/offers` | Child | Monitor approved offers and rewards: validity windows, eligible channels/items, redemption counts, failures, and guest-facing status. Allow temporary suspension only if delegated; creation and pricing policy stay with authorized admin/owner flows. | 3 |
| `/manager/menu/items/[itemId]` | Detail | Item operational details, variants, allergens, notes, station, current availability, recent demand, and linked stock dependencies. Inspect master configuration; edit only delegated operational fields. | 2 |

### 5.8 Team — 4 routes

| Route | Type | Purpose and features | Phase |
| --- | --- | --- | ---: |
| `/manager/team` | Landing | On-duty roster, current floor/station assignments, workload, absent coverage, and handover needs. Reassign service responsibility without changing account roles. Depends on shifts/attendance (Stage 4). | 3 |
| `/manager/team/shifts` | Child | Daily/weekly shift roster, coverage gaps, breaks, swaps, and assignments within the manager's branch authority. Publish permitted changes and retain a change history. | 3 |
| `/manager/team/attendance` | Child | Clock-in/out, lateness, missed punches, and correction requests with evidence/reasons. Follow approval policy; keep payroll calculation outside this dashboard. | 3 |
| `/manager/team/[memberId]` | Detail | Operational staff profile: current shift, assignments, training/service notes where permitted, and relevant activity. Exclude salary, bank information, private HR records, and permission editing. | 3 |

### 5.9 Stock — 5 routes

| Route | Type | Purpose and features | Phase |
| --- | --- | --- | ---: |
| `/manager/stock` | Landing | Branch stock availability, low-stock alerts, near-expiry items, count variances, and menu impact. Display units consistently and separate usable, reserved, and unavailable quantities. | 3 |
| `/manager/stock/movements` | Child | Receiving, consumption, transfers, and count adjustments. Receiving/count tabs and entry dialogs capture quantity, unit, reference, actor, and reason; retain a movement ledger. | 3 |
| `/manager/stock/waste` | Child | Record spoilage, preparation waste, returns, quantity, reason, and related dish/exception. Compare trends and flag adjustments requiring approval. | 3 |
| `/manager/stock/requests` | Child | Raise replenishment requests and monitor approval, expected arrival, partial receipt, and shortages. Request details use a drawer; supplier contracting and purchase authorization remain outside manager scope. | 3 |
| `/manager/stock/items/[ingredientId]` | Detail | Ingredient balance, batches/expiry, unit conversions, movement history, dependent menu items, and replenishment status. | 3 |

### 5.10 Guests — 3 routes

| Route | Type | Purpose and features | Phase |
| --- | --- | --- | ---: |
| `/manager/guests` | Landing | Find guests associated with this restaurant's visits/orders for service assistance. Show permitted contact details, visit history, and current service context; preserve anonymous walk-ins. Feedback/review flows land with Stage 3. | 2 |
| `/manager/guests/feedback` | Child | Reviews and feedback with dish/order context, low-rating alerts, response/follow-up status, and linked recovery exceptions. Publishing replies requires a separately authorized workflow. | 2 |
| `/manager/guests/[guestId]` | Detail | Restaurant-scoped visit/order history, feedback, permitted preferences, consent-aware service notes, and rewards summary from a verified ledger when available. | 2 |

Do not make this a global marketing CRM or bulk customer-export screen. Avoid exposing unnecessary personal information in lists, search, alerts, or exports.

### 5.11 Reports — 4 routes

| Route | Type | Purpose and features | Phase |
| --- | --- | --- | ---: |
| `/manager/reports` | Landing | Daily operating summary with comparable periods, scope/date filters, completed-order totals, collections, demand by channel, service exceptions, and closeout status. Basic stage-2 summary first; the deeper sales/service/stock reports below need Stage 4 data. | 2 |
| `/manager/reports/sales` | Child | Item/category/channel sales, discounts, taxes, refunds, order value, and payment reconciliation. Explain inclusion rules and separate sales recognition from payment collection. | 3 |
| `/manager/reports/service` | Child | Preparation, ready-to-serve, guest-call response, table turnover, reservation no-shows, exceptions, and staff coverage. Drill into source records; show sample size and incomplete timing data. | 3 |
| `/manager/reports/stock` | Child | Consumption, waste, count variance, shortages, and their effect on menu availability. Use approved recipe mappings when calculating expected consumption. | 3 |

### 5.12 Operations — 2 routes

| Route | Type | Purpose and features | Phase |
| --- | --- | --- | ---: |
| `/manager/operations` | Landing | Shift opening/closing checklist, service handover, channel pause/resume, temporary capacity/ETA overrides, and operating notices. Show reason, expiry, owner, and storefront impact for overrides. | 1 |
| `/manager/operations/activity-log` | Child | Search operational actions by actor, entity, time, and action type. Inspect availability changes, payment exceptions, transfers, assignments, and service overrides with before/after values. | 1 |

Operating hours master configuration, taxes, device credentials, tenant branding, and account security remain in authorized settings elsewhere. A manager may report a configuration problem without receiving permission to change it.

## 6. Page layout and navigation behavior

- **Overview:** attention queue first, compact live metrics, floor/kitchen summaries, then shift handover.
- **Orders, calls, payments, and movements:** filterable operational lists with age, state, responsible person, and relevant next action. Preserve filters and scroll when returning from details.
- **Kitchen:** station and item queues with clear age indicators; distinguish preparation delay from ready food awaiting service.
- **Floor:** zone-based table map with a list alternative and accessible status labels.
- **Reports:** date-range summaries, trends, definitions, and source-record drilldowns. Keep historical data visually separate from current live queues.
- **Details:** breadcrumbs, stable reference, status, linked entities, event history, and permission-aware actions. Direct links and refresh must work.

Use query parameters for branch, date, channel, status, station, and search. Use tabs for closely related views, such as pickup/delivery on Live orders or reservations/waitlist. Create/edit, assignment, routine acknowledgement, stock entry, and confirmation use dialogs/drawers; they do not require dedicated `/new` or `/edit` routes in this plan.

Support loading, empty, no-results, failed, stale, unauthorized, and missing-record states. Show last update and retry when live data is stale. Do not present a stale queue as current or an unloaded metric as zero. Preserve drafts when a request fails. Disable repeated submissions while pending and show a clear result.

On smaller screens, collapse the sidebar into a drawer and prioritize the attention queue, orders, floor, and calls. Use the existing semantic design tokens; status must remain understandable without color alone. Support keyboard navigation and reduced motion.

## 7. Shared operational data requirements

These are target contracts, not claims about existing persistence. Start UI work with one canonical restaurant-scoped mock dataset and a shared mutation/query layer. Do not create manager-only copies of storefront orders, waiter sessions, or kitchen tickets.

| Entity | Required relationships and information |
| --- | --- |
| Restaurant/branch configuration | Restaurant ID, branch ID, currency, business timezone, tax/service-charge rules, channel capabilities, operating windows, and business-day cutoff. |
| Order | Stable ID/reference, restaurant/branch, source variant or waiter, channel, optional guest/session, line snapshots, totals, scheduled/promised times, fulfillment state, and separate payment state. |
| Order item | Stable line ID, menu/variant/add-on references and snapshots, quantity, money amounts, notes, station assignment, preparation/service states, and timestamps. |
| Table/session | Stable table ID/zone/capacity; session ID, table history, guest count, assignments, multiple order IDs, open/close times, and outstanding balance. |
| Service request/exception | Restaurant/branch/session/table links, optional order, type, priority, owner, lifecycle, timestamps, reason/notes, and exception escalation. |
| Payment/refund/drawer | Stable transaction ID, allocations, method, confirmed amount, status, provider/reference where relevant, refund linkage, drawer/shift, and audit evidence. |
| Staff/shift | Member ID, branch authority, shift/break intervals, attendance events, station/zone assignments, and scoped operational profile. |
| Stock | Ingredient/unit, batches, movement ledger, count snapshots, waste reasons, replenishment requests, and approved recipe dependencies. |
| Guest/feedback | Optional scoped guest ID, permitted contact/preferences, consent, linked visit/order, feedback and follow-up. |
| Operational event | Actor, restaurant/branch, entity/reference, action, reason, timestamp, before/after values, and version. |

Use integer minor units with an explicit currency. Normalize the current storefront/staff fixtures to one chosen restaurant configuration; never sum currencies. Preserve ordered prices, modifiers, discounts, and tax snapshots even if the current catalog changes. Adopt the plan's canonical identifiers (`order_id`, `order_item_id`, `table_session_id`, `payment_id`, `refund_id`, `service_request_id`, `reservation_id`, `stock_movement_id`, `loyalty_ledger_entry_id`, …) so manager records link to the same entities as every other module.

Every operational event must carry the audit minimum: actor/source, organization/branch, entity/reference, action, reason, timestamp, previous/new state, and correlation/idempotency data (Plan/all/06, Plan/all/16). Financial records are append-oriented: immutable snapshots with corrections as adjustments/refunds/voids, never overwrites.

These contracts are durable-state requirements. A client-mock implementation of this section may validate layout and flow but cannot satisfy the stage gates; the vertical slice must run on server-authoritative records before Phase 1 acceptance.

Keep these lifecycles independent:

- Order acceptance/fulfillment: submitted → accepted → preparing → ready → served/handed over → completed, with explicit rejected/cancelled paths and channel-specific completion evidence.
- Item preparation and service: submitted → preparing → ready → served/handed over; mixed item states must remain visible.
- Payment: unpaid → partially paid → paid, with pending/failed attempts and separate refund records.
- Guest request: new → acknowledged/assigned → in progress → completed, with escalation/cancellation rules.
- Table/session: reservation/occupancy, bill request, closure, cleaning, and availability are distinct operational events.

Map existing storefront status names into this shared contract deliberately. Do not make payment collection automatically imply food service completion, or elapsed time automatically imply a completed order.

### Example joined workflow

1. A guest orders from storefront 7 or 8 at a verified table session, or a waiter submits the order.
2. The order appears once in manager Orders and its item jobs appear in the kitchen queue.
3. Kitchen events update item readiness; waiter service updates handover/served events.
4. Guest calls link to the same table/session and appear in waiter Requests and manager Guest service.
5. Confirmed payment events update order/session balances and the appropriate drawer/closeout.
6. A closed session retains its history; cleaning releases the table. Reports derive from the same events.

For an initial UI-only demo, simulate this workflow in one shared client store and label its limits. Cross-browser/device synchronization and durable reload recovery need a backend; a client module import cannot provide them.

## 8. Metrics and permissions

| Metric | Definition requirement |
| --- | --- |
| Active orders | Non-terminal submitted/accepted/preparing/ready/service-in-progress orders; exclude drafts, cancelled, rejected, and completed orders. |
| Late orders | Active orders past their promised time or a configured stage target; show which threshold was breached. |
| Ready awaiting service | Ready items without a service/handover event; count items separately from orders. |
| Outstanding balance | Non-voided payable amount less confirmed net payment allocations; pending attempts do not count as collected. Flag overpayments separately. |
| Collected amount | Confirmed receipts less confirmed refunds in the selected collection-time window; separate cash and non-cash. |
| Sales | State explicitly which fulfilled orders and event dates are included, whether tax/tips are excluded, and how discounts/refunds affect the result. Never substitute collections for sales. |
| Response/turnaround | Calculate from actual event timestamps, show completed samples, and disclose missing events rather than treating them as zero-duration. |

Use the restaurant's timezone and business-day cutoff consistently. Overview defaults to the current business day/shift; reports permit explicit date ranges. Historic comparisons must use comparable windows and branch scope.

### Required capabilities

This plan's "only within granted limits" rules assume a capability layer that does not exist yet (Plan/all/13 permission examples). Phase 1 can start with the Manager role gate alone, but these capabilities must be named and enforced server-side before the related routes ship:

| Action area | Capability examples |
| --- | --- |
| Orders | `orders.view`, `orders.transition`, `orders.void`, `orders.cancel` |
| Payments | `payments.view`, `payments.refund`, `payments.drawer.manage`, `payments.closeout.submit` |
| Menu | `menu.availability.override` (delegated), `menu.publish` (stays Admin) |
| Table/floor | `floor.seat`, `floor.transfer`, `floor.override.close` |
| Guests | `customers.view`, `customers.notes.write`; `customers.export` stays Admin/owner-only |
| Audit | `audit.view` (scoped, read-only) |

Costs, profit and financial-period controls (`finance.costs.view`, period close/reopen) are **not** granted to Manager in this plan. Until capabilities exist, the role gate is the only control — do not ship action buttons whose limits cannot be enforced.

In production, enforce authenticated membership, restaurant/branch ownership, and capability checks on the server for every read and mutation. Apply the same scope to searches, exports, counts, and linked records. Prevent URL changes from accessing another restaurant's order or guest.

Require reasons and audit events for refunds/voids, monetary adjustments, table transfers, attendance corrections, stock adjustments, and service overrides. Use idempotency and concurrency/version checks for payment and other conflicting mutations. Keep authoritative totals, availability constraints, and legal state transitions server-controlled. UI visibility is a convenience, not authorization.

## 9. Boundaries that keep the dashboard manageable

- No separate sidebar routes for storefront 7 and 8; use the source filter where useful.
- No dedicated Notification, Search, Profile, Help, or Settings modules in the operational sidebar. Alerts/search use header controls; account actions use the existing user menu.
- No separate route for every order status, table zone, payment method, date, or stock movement type.
- No duplication of waiter or kitchen workspaces solely to change the role label. Share records and reusable components while exposing manager capabilities explicitly.
- Detailed records link across modules: order ↔ session ↔ payment, request ↔ exception, menu item ↔ ingredient, and closeout ↔ drawer/shift.
- Future features add routes only when they need a distinct durable workspace; routine actions stay within the existing pages.

## 10. Delivery phases and completion criteria

The 45 patterns describe the complete operational plan, not a requirement to build all pages at once. Phases are aligned to the product's delivery stages (Plan/all/18); the platform gaps in section 2 gate every phase.

| Phase (product stage) | New patterns | Cumulative | Scope |
| --- | ---: | ---: | --- |
| 1 — Core service supervision (Stage 2) | 13 | 13 | Overview; live/history/order detail; kitchen overview; live floor/table detail; guest calls; payments overview; menu monitor/availability; service controls/activity log. Dine-in only. |
| 2 — Payments, guests and offers (Stage 3) | 9 | 22 | Refunds/voids; payment detail; exception queue + detail; offers/rewards monitoring; menu item detail; guests/feedback/detail; basic daily reports. |
| 3 — Operations depth (Stage 4) | 22 | 44 | Kitchen stations + detail; reservations/waitlist + detail; session history + detail; cash drawer; closeouts + detail; team/shifts/attendance/member; full stock module; advanced sales/service/stock reports. |
| 4 — Later channels (Stage 5) | 1 | 45 | Scheduled orders when pickup/delivery land. Multi-branch comparison is deferred beyond this plan. |

Hide destinations until their phase is usable; do not ship dozens of empty pages. Phase 1 should first demonstrate one coherent guest → order → kitchen → waiter → payment → table-close journey, including a delayed item and a guest call — running on the durable vertical slice, not on mock-only data. The shared data model must allow the later phases without forking its entities.

### Acceptance checks

1. Navigation contains exactly the planned modules and implemented-phase destinations; details have breadcrumbs and correct active parents.
2. Every implemented route supports direct navigation, refresh, return navigation, and permission/missing-record states.
3. A storefront-origin order and a waiter-origin order appear in the same manager queue with their original options and source identifiers — this requires the real storefront → staff integration, not mock stores.
4. Kitchen readiness, waiter service, guest-call completion, and payment collection update related views consistently; order and payment states remain independent.
5. Table/session links remain correct after reassignment or transfer; closing preserves history and does not discard unpaid balances.
6. Availability overrides affect both storefront variants and waiter ordering, with reason, expiry, and audit history.
7. Amounts reconcile using one branch currency/tax configuration after fixture normalization; partial payment, refund, pending/failed payment, and overpayment cases are distinguishable.
8. Date/branch filters, metric definitions, stale-data indicators, empty states, and retry behavior are explicit.
9. Manager access stays inside restaurant/branch scope and delegated capabilities; costs/profit and Admin-only settings are denied server-side, not merely hidden.
10. Mock demonstrations disclose persistence/synchronization limits and cannot pass Phase 1 acceptance; production acceptance separately verifies server authorization, authoritative events, concurrency, and durable storage.

## 11. Alignment with existing module plans

Use the broader module specifications as domain references, while keeping manager responsibilities within the boundaries above:

- [Orders, kitchen, and service](Plan/all/06-orders-kitchen-and-service.md)
- [Tables, reservations, and floor](Plan/all/09-tables-reservations-and-floor.md)
- [Dashboard and analytics](Plan/all/10-admin-dashboard-and-analytics.md) — reuse metric principles, not owner/admin scope.
- [Finance and accounting](Plan/all/12-finance-and-accounting.md) — operational reconciliation only here.
- [Employees, roles, and shifts](Plan/all/13-employees-roles-and-shifts.md)
- [Inventory, procurement, and recipes](Plan/all/14-inventory-procurement-and-recipes.md)

**Recommended full plan: 12 sidebar sections + 21 child destinations + 12 contextual detail patterns = 45 page patterns. Initial delivery: 13 core patterns (Phase 1).**
