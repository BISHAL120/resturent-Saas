# 01 — Experience and Design System

## Target

Deliver a premium, fast, accessible mobile guest experience and a dense but understandable desktop/tablet operations interface using one coherent design language.

## Requirements

### Guest storefront

- Mobile-first from 320 px upward; comfortable one-hand usage.
- Restaurant identity is visible without delaying primary actions.
- Sticky access to Menu, Cart/Order, and Help when contextually relevant.
- Ordering actions have large touch targets and immediate feedback.
- Prices, availability, dietary attributes, allergens, and preparation notes are easy to scan.
- Persistent cart survives refresh and safe navigation.
- Skeleton, empty, offline, slow-network, error, expired-code, closed, and sold-out states are designed.

### Operations workspace

- Desktop-first with tablet support for floor and kitchen use.
- Navigation adapts to permissions; unavailable modules are not merely visually disabled.
- Live queues emphasize urgency, elapsed time, table, and next action.
- Tables support search, filters, sorting, saved views, bulk actions where safe, and export where authorized.
- Destructive, financial, and irreversible actions require reason and confirmation.

## Information architecture

### Guest navigation

- Home
- Menu
- Cart / Current order
- Offers
- Wi-Fi
- Reviews / Feedback
- Restaurant info, location, hours, contact, social links
- Account or guest profile

### Admin navigation

- Overview
- Orders
- Kitchen
- Tables & reservations
- Menu
- Customers
- Finance
- Inventory
- Employees
- Marketing & content
- Reports
- Settings & audit

## Design tokens

- Brand tokens are organization/branch configurable.
- Semantic colors are reserved for success, warning, danger, info, and neutral status.
- Typography, spacing, radius, shadow, motion, focus, and elevation tokens are shared.
- Menu photography uses defined aspect ratios, focal points, placeholders, compression, and alt text.
- Dark mode is optional for guests and recommended for kitchen displays; status contrast must remain compliant.

## Component foundation

- Buttons, links, chips, badges, inputs, selects, comboboxes, dialogs, drawers, sheets, tabs, cards, tables, toasts, alerts, breadcrumbs, pagination, date/time controls, charts, and command search.
- Domain components: menu card, modifier selector, allergen badge, money breakdown, table badge, order ticket, kitchen timer, service request, customer identity badge, stock alert, KPI card.
- Forms use schema-based validation with accessible error summaries and inline errors.

## Interaction rules

- Use bottom sheets/drawers for mobile item customization and cart actions.
- Never hide final price changes; show deltas for modifiers and a full order breakdown.
- Prevent duplicate submissions with client locking and server idempotency.
- Optimistic updates are allowed only when failure can be clearly rolled back.
- Live data shows last-updated and disconnected/reconnecting state.
- Motion respects reduced-motion preferences and never blocks ordering.

## Accessibility and localization

- Target WCAG 2.2 AA.
- Keyboard navigation and visible focus across admin; screen-reader labels throughout.
- Minimum 44×44 px touch targets for guest controls.
- Locale-aware currency, number, date, and time formatting.
- Translation-ready copy; no text embedded in images.
- RTL layout must remain possible even if not included in Release 1.
- Allergens cannot be communicated by color alone.

## Implementation plan

- Build tokens and primitives before page-specific styling.
- Create guest and admin shells with responsive navigation.
- Maintain Storybook or an equivalent component catalog.
- Add visual regression coverage for core components and key viewport sizes.
- Measure Core Web Vitals on realistic mobile hardware and networks.

## Acceptance criteria

- A guest can reach menu, add an item, inspect cart, submit an order, and request help using keyboard or touch.
- Key flows work at 320, 375, 768, 1024, and 1440 px without clipped content.
- Every async surface has loading, empty, success, error, and retry behavior.
- Price, allergen, availability, and order status are readable without relying on color.
- Staff can distinguish new, accepted, preparing, ready, served, cancelled, and delayed orders at a glance.
