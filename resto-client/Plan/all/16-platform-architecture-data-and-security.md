# 16 — Platform Architecture, Data, Integrations, and Security

## Target

Provide a secure, evolvable platform foundation where guest and admin experiences share authoritative business rules, real-time operations remain recoverable, and sensitive data is protected.

## Requirements

- Keep authoritative validation, authorization, pricing, state transitions, and tenancy on the server.
- Preserve transactional integrity while supporting recoverable real-time projections and background work.
- Use clear module ownership, versioned contracts/events, canonical IDs, and immutable snapshots where required.
- Protect secrets, credentials, PII, payment data, audit records, and cross-branch boundaries.
- Make integrations idempotent, observable, replaceable, and safe to disconnect.

## Recommended logical architecture

- Responsive web applications: guest storefront, admin workspace, kitchen/floor display modes.
- Backend-for-frontend/API with server-side authentication, authorization, validation, pricing, and orchestration.
- Relational database for transactional records and referential integrity.
- Cache/rate-limit/session layer where operationally needed.
- Object storage/CDN for menu/content media and generated QR assets.
- Durable job queue/outbox for notifications, integrations, exports, and analytics projection.
- Real-time gateway for order/table/service updates backed by durable database events.
- Analytics/reporting projections separated from transaction writes but reconcilable.

Start as a modular monolith with explicit module boundaries and transactional consistency. Extract services only when scale, reliability, or team boundaries justify the cost.

## Suggested application stack

- Next.js with TypeScript for guest and admin web surfaces.
- Accessible headless component primitives and a repository-owned design system.
- Schema validation shared at boundaries; server repeats all authorization and business validation.
- PostgreSQL for core data; ORM/query tooling selected after schema/prototype review.
- Automated API contract generation/documentation.
- Provider adapters for payment, email/SMS, maps, analytics, accounting/POS.

These are recommended defaults, not approval to lock versions before implementation discovery.

## Module boundaries

- Identity/access, venues/entry points, catalog, cart/pricing, orders, payments, tables/reservations, customers/loyalty, staff, inventory, finance, content/marketing, notifications, reporting/audit.
- Each module owns its write rules and publishes versioned domain events.
- Cross-module references use canonical IDs; copies are deliberate immutable snapshots only.
- Avoid direct client writes to operational tables.

## API and event standards

- Versioned request/response schemas with stable error codes and correlation ID.
- Idempotency keys for order, payment, refund, stock consumption, notification, and webhook operations.
- Cursor pagination for growing timelines/queues.
- Optimistic concurrency/version field for contested records.
- Timestamps stored in UTC; branch timezone/business date stored or derived by a versioned policy.
- Money stored in integer minor units/decimal with ISO currency.
- Domain events include event ID, type/version, aggregate ID/version, occurred/recorded time, actor/source, correlation/causation IDs.

## Security requirements

- Secure, HTTP-only, same-site session cookies; rotation, expiry, revocation, CSRF protection where applicable.
- Password/OTP protections, rate limiting, credential stuffing defenses, and secure recovery.
- Server-enforced RBAC plus organization/branch/resource ownership checks.
- Encrypt transport and sensitive stored values/secrets; use managed secret storage and key rotation.
- Strict input validation, output encoding, content security policy, safe upload processing, dependency scanning.
- Payment scope minimized through hosted/tokenized provider components when possible.
- PII field classification, minimization, redaction, retention, deletion/anonymization, export controls.
- Audit log is append-only/tamper-evident operationally and access-controlled.

## Audit record minimum

- Event/action, actor and impersonation context, organization/branch, target type/ID, time, source/IP/device risk as appropriate, before/after or safe diff, reason, correlation ID, result.
- Never store passwords, OTPs, full payment credentials, Wi-Fi secrets, or unnecessary sensitive payloads in logs.

## Integrations

- Payment gateway, email/SMS, maps/directions, analytics, accounting, review providers, optional POS/delivery.
- Each adapter defines credentials, scopes, data mapping, idempotency, retry, rate limits, webhook verification, monitoring, fallback, reconciliation, and disconnect behavior.
- Provider failure must degrade the affected feature without corrupting core order state.

## Core entity relationship summary

```text
Organization → Branch → EntryPoint → Table → TableSession
                    └→ Menu → Item/Modifier → Recipe → Ingredient
Visitor → Visit → Cart → Order → OrderItem
                Customer ↗       ├→ Payment/Refund
                                 ├→ ServiceRequest
                                 └→ Loyalty/Offer effects
Employee → Role/Permission, Shift, Assignments, Audit actions
```

## Implementation plan

1. Record architecture decisions, domain ownership, ID conventions, and threat model.
2. Establish database/session/RBAC/audit foundations and shared API/error/event contracts.
3. Implement modular business capabilities behind server boundaries in roadmap order.
4. Add outbox/jobs, provider adapters, real-time reconciliation, analytics projections, and security hardening.
5. Continuously test tenancy, permissions, idempotency, migrations, secret leakage, backup, and recovery.

## Acceptance criteria

- Tenant/branch isolation and permission denial are covered by server integration tests.
- Every money- or inventory-impacting retry is idempotent.
- Lost real-time connections recover from durable versions/events.
- Logs and client bundles contain no provider secrets, full payment data, Wi-Fi password, or sensitive tokens.
- Backups restore into a verified environment with documented recovery targets.
- Module API/event contracts and ownership are documented before parallel implementation.
