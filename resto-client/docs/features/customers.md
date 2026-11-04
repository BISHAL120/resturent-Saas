# Customers (CRM)

## Purpose

Stores guest profiles for repeat business: contact details, consent, visit
counters and lifetime spend.

## Rules

1. Customers are tenant-scoped; every lookup uses `{ id, organizationId }`.
2. Email/phone are optional; search matches name, phone or email
   (case-insensitive for text fields).
3. Consent (`marketingOptIn`) is explicit and defaults to false.
4. Updates write an `AuditLog` row with before/after in the same transaction.
5. Lifetime counters are maintained by order/payment flows (not by this API).

## Screen

`/admin/customers` (`components/admin/customers-live.tsx`) supports search,
infinite pagination and an edit dialog for name, notes and marketing consent.
Rows show visits, lifetime spend and consent.

## Endpoints

`GET /api/v1/admin/customers` (search + keyset pagination),
`GET /api/v1/admin/customers/[customerId]`,
`PATCH /api/v1/admin/customers/[customerId]`.

See [admin API](../api/admin.md).