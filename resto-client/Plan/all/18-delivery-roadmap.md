# 18 — Delivery Roadmap and Stage Gates

## Target

Deliver a narrow, production-shaped vertical slice first, validate it with a real table workflow, and expand only after each stage’s evidence gate is met.

## Requirements

- Sequence work by dependency and operational proof, not by page count.
- Complete and demonstrate each stage gate before broadening the next stage.
- Include guest, staff, server rules, data, audit, analytics, failure recovery, tests, and training in each usable slice.
- Keep scope/configuration decisions visible and assign an owner before implementation.
- Use measured real-service evidence to prioritize post-MVP expansion.

Durations are planning ranges, not commitments. Team size, integrations, local payment/tax rules, content readiness, and hardware affect them.

## Stage 0 — Discovery and decisions (1–2 weeks)

### Deliver

- Confirm business model, first branch, ordering modes, payment methods, currency/tax/service-charge rules.
- Observe guest, server, cashier, kitchen, manager, and closing workflows.
- Inventory table layout, menu/modifiers, devices, printers/displays, Wi-Fi/network constraints.
- Approve domain glossary, metric dictionary draft, roles/permissions, privacy/retention needs.
- Low-fidelity guest/order/kitchen prototypes and technical spikes for entry token and real-time recovery.

### Gate

- Owner and operational representatives approve the Release 1 journey, exceptions, data boundaries, and success metrics.
- No implementation expansion until core table/order/payment decisions are explicit.

## Stage 1 — Foundation and vertical slice (3–5 weeks)

### Deliver

- Project setup, environments, CI, observability baseline.
- Design tokens, guest/admin shells, accessible primitives.
- Organization/branch/table/entry point, anonymous visitor/visit/table session foundations.
- Minimal menu/category/item/modifier read model.
- One real QR/NFC entry → table-aware menu → cart → server-priced submit.
- Staff order queue and minimal kitchen accept/preparing/ready/served workflow.
- Guest status page; manual/pay-later payment state.
- Server authentication/RBAC for staff and append-only audit basics.

### Gate

- At a test table on a real mobile device, an anonymous guest places exactly one correctly priced order; it appears once in staff/kitchen, progresses to served, and reconciles in the database.
- Invalid/forged table context, duplicate submit, refresh, and reconnect tests pass.

## Stage 2 — Storefront and operational MVP (3–5 weeks)

### Deliver

- Full storefront content, branch hours/location/contact/social.
- Complete menu search/filter/item customization/availability.
- Order management exceptions, service requests, table sessions/floor view.
- Basic customer timeline, admin dashboard, daily sales and payments.
- Menu/content/table/entry-point administration.
- Responsive, accessibility, performance, security, backup/restore hardening.

### Gate

- Staff run a full simulated service with multiple tables/devices/orders and no manual re-entry.
- Orders, tables, customers, and daily financial totals reconcile; support/runbooks and training are ready.

## Stage 3 — Payment, identity, and retention (3–5 weeks)

### Deliver

- Online payment integration, signed webhooks, receipts, refunds/reconciliation.
- Optional customer accounts and safe anonymous order claiming.
- Loyalty ledger and controlled offers.
- Wi-Fi access, feedback/review flows, transactional notifications.
- Consent center, export/deletion workflows, deeper acquisition analytics.

### Gate

- Payment disconnect/retry/webhook tests reconcile without duplicate order/charge.
- Account claim, loyalty earn/redeem/reverse, and marketing suppression tests pass.

## Stage 4 — Restaurant operations depth (4–7 weeks)

### Deliver

- Reservations/waitlist and enhanced floor management.
- Inventory, recipes, consumption, counts, waste, suppliers, procurement.
- Expense, cash drawer, period close, COGS and profit estimates.
- Employee shifts/attendance and operational assignments.
- Advanced reports/exports and alerting.

### Gate

- Inventory movement reconstructs stock; order consumption is idempotent.
- Finance close reconciles orders/payments/refunds/cash and discloses estimated costs.
- Permission matrix and audit evidence pass role review.

## Stage 5 — Scale and optimization (ongoing)

### Candidates

- Multi-branch control/comparison and branch templates.
- Pickup/delivery and third-party/POS/accounting integrations.
- Split/shared bills, tipping, gift cards, subscriptions/catering.
- Forecasting, menu engineering, advanced segmentation and experiments.
- PWA offline refinements or native apps only if usage proves the need.

### Gate

- Each candidate has measured user/business demand, clear ownership, privacy/security review, and an experiment or rollout plan.

## Dependency map

| Capability | Depends on |
| --- | --- |
| Table ordering | Entry point, branch/table, visitor/session, menu, pricing |
| Kitchen display | Order state/events, station routing, real-time recovery |
| Loyalty/offers | Customer identity, immutable orders/payments, rule versioning |
| Profit reporting | Order finance, refunds, recipe/item costs, expenses |
| Inventory automation | Catalog IDs, recipes, completed order events, units |
| Campaign attribution | Entry/visit identity, consent, customer/order linkage |
| Multi-branch | Tenant/branch scoping proven in every prior module |

## Implementation plan

### Recommended order within each stage

1. Agree user story, states, permissions, data contract, and acceptance test.
2. Implement server rules and persistence.
3. Implement the smallest usable UI across guest and staff sides.
4. Add events, audit, analytics, errors, and recovery.
5. Run automated and real workflow tests.
6. Demonstrate against the stage gate and record decisions before expansion.

## Decisions still needed from the restaurant owner

- Restaurant/brand and number of initial branches.
- Country, currency, timezone, languages, tax/service/tip rules.
- Dine-in only vs pickup/delivery in initial launch.
- Required contact details for guest checkout.
- Payment providers and pay-later/cash/table-tab policy.
- Kitchen hardware/stations and printer/KDS requirements.
- Shared bill, split bill, add-more-items, cancellation, refund rules.
- Wi-Fi access conditions and credential rotation policy.
- Loyalty/offer goals and marketing channels.
- Reservation capacity/turn-time/deposit/no-show policy.
- Employee roles, approval thresholds, shifts/attendance needs.
- Inventory depth and accounting/POS integrations.
- Privacy retention, consent regions, and legal review owner.

## Acceptance criteria

The product is ready for public launch only when guest ordering and staff fulfillment work on real hardware and network conditions; server-side access and pricing are verified; table/customer/order/payment records reconcile; privacy and operational disclosures are approved; monitoring, backup/restore, and manual fallbacks are proven; and staff have completed an end-to-end rehearsal.
