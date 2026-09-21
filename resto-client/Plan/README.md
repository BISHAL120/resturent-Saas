# Restaurant Management Platform — Master Plan

## Purpose

This folder is the implementation source of truth for a restaurant platform with two connected products:

1. A mobile-first restaurant storefront opened from a table QR code, NFC tag, search result, shared link, or social profile.
2. A role-based management workspace for orders, kitchen operations, customers, tables, finance, employees, inventory, content, and reporting.

The differentiator is context-aware hospitality. A guest who taps an NFC tag at Table 12 should immediately receive a relevant experience, while the restaurant receives a reliable table, session, order, and customer trail without forcing account creation.

## Product principles

- Guest first: browsing and ordering must work without registration.
- Context without friction: venue, branch, table, entry channel, campaign, and visit context are captured automatically.
- Progressive identity: start anonymous, then safely link visits to an account, phone, email, or loyalty profile when the guest chooses.
- One operational truth: storefront, POS/order queue, kitchen, tables, finance, and CRM use the same IDs and events.
- Mobile and low-bandwidth by default: table-side use must remain fast on weak connections.
- Privacy by design: collect only necessary data, explain tracking, and provide consent and deletion controls.
- Server authority: price, availability, discounts, permissions, totals, order state, and table identity are validated on the server.
- Configurable rather than hard-coded: branding, hours, taxes, service charge, menu availability, Wi-Fi sharing, and ordering modes vary by branch.

## Shared lifecycle

```text
QR/NFC/search/social link
          ↓
Entry token validation + venue/table context
          ↓
Anonymous visitor UUID + visit/session
          ↓
Storefront → menu → cart → server-priced checkout
          ↓
Order → payment → kitchen → serve/collect/deliver
          ↓
Customer profile, loyalty, finance, inventory, analytics
```

## Plan index

| File | Module | Primary outcome |
| --- | --- | --- |
| [00-product-vision-and-success.md](00-product-vision-and-success.md) | Product strategy | Scope, actors, outcomes, KPIs, and boundaries |
| [01-experience-and-design-system.md](01-experience-and-design-system.md) | UX and design system | Mobile storefront and operations UI rules |
| [02-guest-entry-identity-and-consent.md](02-guest-entry-identity-and-consent.md) | QR/NFC and visitor identity | Safe anonymous attribution and table context |
| [03-storefront-and-restaurant-discovery.md](03-storefront-and-restaurant-discovery.md) | Public website | Hero, restaurant story, locations, hours, CTAs |
| [04-menu-and-catalog.md](04-menu-and-catalog.md) | Menu | Browse, search, modifiers, availability, allergen data |
| [05-cart-checkout-and-payments.md](05-cart-checkout-and-payments.md) | Commerce | Cart, pricing, checkout, payment, receipts |
| [06-orders-kitchen-and-service.md](06-orders-kitchen-and-service.md) | Fulfillment | Order queue, KDS, status, service requests |
| [07-accounts-loyalty-and-offers.md](07-accounts-loyalty-and-offers.md) | Retention | Optional accounts, identity claiming, loyalty, offers |
| [08-guest-services-and-engagement.md](08-guest-services-and-engagement.md) | Guest utilities | Wi-Fi, reviews, social, contact, feedback |
| [09-tables-reservations-and-floor.md](09-tables-reservations-and-floor.md) | Front of house | Tables, sessions, floor plan, reservations |
| [10-admin-dashboard-and-analytics.md](10-admin-dashboard-and-analytics.md) | Command center | Live status, KPIs, trends, alerts |
| [11-customer-crm.md](11-customer-crm.md) | Customer management | Unified anonymous and known customer history |
| [12-finance-and-accounting.md](12-finance-and-accounting.md) | Finance | Sales, costs, refunds, tax, profit reporting |
| [13-employees-roles-and-shifts.md](13-employees-roles-and-shifts.md) | Workforce | Staff, RBAC, shifts, attendance, accountability |
| [14-inventory-procurement-and-recipes.md](14-inventory-procurement-and-recipes.md) | Stock | Ingredients, recipes, purchasing, waste, COGS |
| [15-content-marketing-and-notifications.md](15-content-marketing-and-notifications.md) | Growth | CMS, campaigns, messaging, review operations |
| [16-platform-architecture-data-and-security.md](16-platform-architecture-data-and-security.md) | Platform | Architecture, contracts, security, audit, integrations |
| [17-testing-deployment-and-operations.md](17-testing-deployment-and-operations.md) | Quality | Test strategy, observability, rollout, recovery |
| [18-delivery-roadmap.md](18-delivery-roadmap.md) | Delivery | Stage gates, dependencies, and release sequence |

## Canonical identifiers

All modules must preserve these IDs rather than copying loose text between systems:

- `organization_id`, `venue_id`, `branch_id`
- `entry_point_id`, `table_id`, `table_session_id`
- `visitor_id`, `visit_id`, `customer_id`, `account_id`
- `menu_id`, `menu_item_id`, `modifier_id`, `price_id`
- `cart_id`, `order_id`, `order_item_id`, `payment_id`, `refund_id`
- `reservation_id`, `service_request_id`
- `employee_id`, `shift_id`, `role_id`
- `ingredient_id`, `recipe_id`, `stock_movement_id`, `supplier_id`
- `offer_id`, `loyalty_ledger_entry_id`, `campaign_id`

## Definition of ready for implementation

A module is ready only when its user stories, routes/screens, data contracts, permissions, states, acceptance criteria, analytics events, and dependencies are agreed. Visual mockups alone do not make a module ready.

## Scope assumptions to validate

- Initial release supports one organization and one branch but keeps organization/branch IDs in the model.
- Dine-in is the first ordering mode; pickup, delivery, reservations, and multi-branch controls are staged.
- Guests can order anonymously; accounts improve continuity but are never required for menu access.
- A QR/NFC entry token identifies a configured entry point. A client-provided table number is never trusted by itself.
- Online and pay-at-counter/table payment methods can coexist by branch configuration.
- Currency, tax, service charge, timezone, language, and receipt rules are branch configuration, not code constants.

## Explicit non-goals for the first release

- A full general ledger or payroll engine.
- A third-party food marketplace.
- Complex delivery fleet dispatch.
- AI recommendations before sufficient consented behavioral data exists.
- Native mobile apps before the responsive web experience is proven.

