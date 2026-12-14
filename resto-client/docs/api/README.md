# API reference

All business endpoints are versioned under `/api/v1` and namespaced by role:
`/admin`, `/manager`, `/waiter`, `/kitchen`, `/storefront`. Authentication is a
Better Auth session cookie; the tenant is resolved from the request host or a
trusted internal proxy header.

## Envelope

Success:

```json
{ "success": true, "data": {} }
```

Failure:

```json
{ "success": false, "error": { "code": "VALIDATION_ERROR", "message": "…", "details": {} } }
```

Every response carries `x-request-id`. Lists use keyset pagination:

```json
{ "success": true, "data": { "items": [], "nextCursor": null } }
```

Query parameters: `limit` (1–100, default 25) and `cursor` (opaque, from `nextCursor`).

## Headers

| Header | When |
|---|---|
| `Content-Type: application/json` | every request with a body |
| `Origin` or `Sec-Fetch-Site: same-origin` | every mutation |
| `Idempotency-Key` | order creation, payment capture and guest checkout |
| `x-order-token` | guest order tracking and waiter calls |
| `x-request-id` | optional, echoed back |

## Authentication and authorization

- No session on a protected route: `401 UNAUTHENTICATED`.
- Session without membership in the host's tenant: `403 FORBIDDEN`.
- Inactive member awaiting approval: `403 FORBIDDEN`.
- Role not permitted: `403 FORBIDDEN`.
- Lapsed subscription for a non-admin: `403 SUBSCRIPTION_INACTIVE`.
- Unknown or foreign tenant: `404 TENANT_NOT_FOUND` / `404 NOT_FOUND`.

The error catalogue is in [errors.md](errors.md). Endpoint reference pages are
generated from the route contracts; run `pnpm docs:api` to refresh them.

## Manual payments

There is no payment provider in this server. Staff record manual cash/card/wallet
payments; Admins record refunds. The server maintains the payment ledger, balances
and the `served + paid → completed` order transition. There are no checkout or
webhook endpoints.

## Hosts in development

Use a tenant subdomain, for example `http://saffron-salt.localhost:4000/api/v1/waiter/floor`.
The apex host has no tenant and returns `404 TENANT_NOT_FOUND` for tenant endpoints.
