# 00 — Product Vision and Success

## Target

Create a coherent guest and restaurant operating platform that reduces ordering friction, improves table service, and gives management trustworthy operational and financial visibility.

## Requirements

- Connect the guest storefront and staff workspace through shared authoritative records.
- Support anonymous table ordering without making account creation a prerequisite.
- Give every operational/financial change a traceable source and state.
- Measure guest, service, and business outcomes using agreed definitions.
- Prove the concept with a narrow real-table workflow before expanding scope.

## Problems to solve

| Pain point | Product response |
| --- | --- |
| Guests wait for menus or staff | QR/NFC opens a table-aware menu instantly |
| Static QR menus feel like PDFs | Searchable, available, customizable, orderable menu |
| Orders are retyped or misheard | Structured digital order goes directly to operations |
| Staff cannot see table intent | Live table sessions, orders, and service requests |
| Anonymous visitors disappear | Privacy-aware visitor and visit IDs with optional account claiming |
| Offers are difficult to measure | Offer issuance and redemption tied to visits and orders |
| Managers reconcile multiple sources | Shared order/payment/customer/inventory records |
| Revenue is visible but profit is unclear | Cost, waste, discounts, refunds, and COGS reporting |

## Primary actors

- Anonymous guest: scans/taps, browses, orders, requests service, optionally identifies.
- Registered customer: retains history, preferences, loyalty, offers, and receipts.
- Server/cashier: manages table sessions, confirms cash orders, serves and closes orders.
- Kitchen staff: sees production tickets and updates preparation state.
- Floor manager: monitors tables, exceptions, staff, voids, discounts, and service quality.
- Finance manager/accountant: reconciles sales, payments, refunds, tax, costs, and exports.
- Inventory/procurement staff: manages ingredients, receiving, adjustments, waste, and suppliers.
- Marketing/content manager: updates storefront, menus, campaigns, offers, and review prompts.
- Owner/admin: controls organization settings, branches, roles, integrations, and audit access.

## Core guest journeys

1. Tap/scan at a table → identify venue/table → browse menu → customize item → order → track status → request bill → review.
2. Open public link → explore restaurant → view menu/hours/location → reserve, call, or start pickup order.
3. Return anonymously → reuse visitor ID → see relevant non-sensitive preferences/offers → optionally create account and claim eligible history.
4. Sign in → redeem offer/loyalty → pay → access receipt and order history.

## Core staff journeys

1. New dine-in order appears with table context → validate/accept → kitchen prepares → server delivers → payment closes session.
2. Guest requests water/bill/help → assigned floor staff receives alert → acknowledges → completes request with response-time tracking.
3. Manager sees item unavailable → toggles branch availability → storefront and kitchen update immediately.
4. Owner reviews daily sales, average order value, discounts, refunds, labor, COGS, and estimated profit with drill-down.

## Outcome metrics

### Guest and conversion

- QR/NFC landing success rate.
- Menu view, add-to-cart, checkout-start, and paid-order conversion.
- Median time from entry to first item added and order submitted.
- Cart abandonment and payment failure rate.
- Repeat visitor rate and voluntary account-claim rate.
- Offer claim and redemption rate.

### Operations

- Order acceptance, preparation, ready-to-serve, and completion time.
- Order correction, void, refund, and complaint rate.
- Service-request acknowledgement and resolution time.
- Table turnover time and session occupancy accuracy.
- Item stockout frequency and time-to-disable unavailable products.

### Business

- Gross sales, net sales, average order value, order count.
- Discount, refund, tax, service charge, and tip totals.
- COGS, waste, labor cost, and estimated gross/operating margin.
- Customer retention, visit frequency, lifetime value estimate.
- Review prompt completion and rating trend.

## Functional boundaries

### Release 1 must prove

- Valid QR/NFC entry, anonymous visitor identity, table context.
- Menu browsing with item/modifier availability.
- Server-priced cart and dine-in order submission.
- Live staff order queue and basic kitchen state transitions.
- Guest order status and service requests.
- Basic admin menu, table, order, customer, and daily sales views.
- Role permissions, audit log, responsive UI, and essential observability.

### Later expansion

- Integrated online payment and split bills.
- Loyalty, offers, reservations, pickup/delivery.
- Ingredient-level inventory and recipe costing.
- Advanced finance, staffing, marketing automation, and multi-branch comparison.

## Implementation plan

1. Validate actors, journeys, business rules, and success metrics with restaurant stakeholders.
2. Turn the Release 1 journey into wireframes, domain/state models, and executable acceptance tests.
3. Build and validate the Stage 1 vertical slice defined in the roadmap.
4. Measure real service performance and prioritize expansion from evidence.

## Acceptance criteria

The concept is validated when a real guest can scan at a configured table, place an accurate order without staff re-entry, staff can fulfill it end-to-end, and the resulting order is reflected consistently in customer, table, finance, and analytics records.
