# 17 — Testing, Deployment, and Operations

## Target

Release safely with evidence that guest ordering, operational workflows, financial records, security controls, and recovery behavior work under realistic conditions.

## Requirements

- Cover business rules, integrations, complete workflows, accessibility, performance, security, and recovery.
- Keep environments/secrets/data isolated and deployments/migrations reversible or forward-fixable.
- Gate releases on evidence from production-like hardware, network, menu, and workload conditions.
- Detect both technical failures and silent business inconsistencies.
- Maintain trained owners, runbooks, fallbacks, backups, restore proof, and incident review.

## Test strategy

### Unit and property tests

- Pricing, discount allocation, tax/service charge, rounding, refund limits.
- Offer/loyalty eligibility and ledger balance.
- Order/table/payment state transitions.
- Unit conversion, recipe consumption, inventory balance.
- Business date, hours, scheduling, timezone/DST behavior.
- Permission decision functions and retention rules.

### Integration tests

- Database constraints, transactions, idempotency, optimistic concurrency.
- Authentication/session/RBAC and cross-branch isolation.
- Payment/notification/provider adapters with signed webhook fixtures.
- Outbox/jobs retry and deduplication.
- Analytics/report aggregation reconciliation.

### End-to-end journeys

- New device QR/NFC entry → anonymous ID → menu → cart → order → kitchen → served → receipt.
- Price/availability changes during checkout.
- Payment succeeds with client disconnect/webhook delay.
- Multiple guests and orders at one table.
- Service request acknowledgement/completion.
- Guest account claim and safe history linkage.
- Staff role denial, role change, and offboarding.
- Refund, loyalty reversal, finance reconciliation.
- Offline/reconnect for kitchen/floor screens.

### Quality checks

- Accessibility automation plus manual keyboard/screen-reader review.
- Responsive and visual regression for target viewports.
- Performance budgets and load tests for peak scans/order bursts/kitchen updates.
- Security threat modeling, dependency/static/dynamic scanning, authorization test matrix.
- Disaster recovery restore drill and integration failure exercises.

## Environments and data

- Local, test, staging, and production with separate secrets/data.
- Seed deterministic demo branches, tables, menu, users, orders, and inventory.
- Never copy production PII into lower environments without approved anonymization.
- Migrations are reviewed, backward-compatible during rollout where needed, and include rollback/forward-fix plan.
- Feature flags are scoped, owned, observable, and removed after stabilization.

## CI/CD gates

- Format/lint/typecheck.
- Unit/integration tests and migration validation.
- Build, dependency/license/security checks.
- Critical end-to-end smoke flows.
- Preview/staging review for visual/content changes.
- Production deployment with health checks, progressive rollout, and rollback criteria.

## Observability

- Structured logs with correlation/order/payment/job IDs and redaction.
- Metrics: traffic, latency, errors, saturation, order submission, payment, webhook, jobs, socket/reconnect, notification delivery.
- Traces across checkout → order → payment → kitchen/notification where practical.
- Business monitors for missing kitchen tickets, stuck payments, unreconciled totals, duplicate risk, stock-consumption lag.
- Alerts have owner, severity, threshold, runbook, and escalation path.

## Reliability and recovery targets

- Define SLOs before launch for storefront availability, order submission, staff queue latency, and payment processing.
- Establish RPO/RTO for transactional and media/config data.
- Automated backups plus periodic restore verification.
- Degraded modes: menu browsing during noncritical outage, durable order polling when real-time fails, manual operational fallback documented.
- Incident roles, status communication, timeline, evidence retention, post-incident review.

## Release readiness checklist

- Production entry points tested against correct branch/table.
- Menu/prices/taxes/hours/payment methods verified by restaurant owner.
- Staff roles and devices verified; kitchen/floor training completed.
- Refund, cancellation, outage, and manual fallback practiced.
- Privacy/terms/allergen/payment disclosures approved.
- Analytics definitions and finance opening balances confirmed.
- Support contacts, runbooks, dashboards, alerts, backup/restore evidence ready.

## Implementation plan

1. Build test fixtures and CI gates alongside the first domain code, not after feature completion.
2. Add integration/E2E environments and critical guest-to-kitchen workflow automation.
3. Add observability, business monitors, load/security/accessibility tests, and runbooks.
4. Rehearse degraded service, rollback, backup restore, and incident response.
5. Run a production-readiness review and progressive launch with explicit stop/rollback triggers.

## Acceptance criteria

- Critical path tests run automatically and pass against a production-like environment.
- Peak-load test meets agreed latency/error thresholds without duplicate orders.
- A restore drill proves documented recovery, not merely backup creation.
- Staff can complete a simulated service during real-time/provider degradation.
- Release decision includes named owners, known risks, rollback triggers, and evidence links.
