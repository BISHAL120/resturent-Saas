# Security model

This server assumes a hostile network and a compromised browser can reach every
public route. Security is enforced at the transport, tenant, membership and
business layers.

## Identity

- Better Auth owns authentication: `User`, `Session`, `Account` and
  `Verification`. It does not own tenancy.
- The application owns `Organization`, `Member` and `Invitation`, and every
  authorization decision. Better Auth's organization plugin is not mounted.
- Passwords are hashed by Better Auth; this server never stores plaintext.
- Sessions live in PostgreSQL (`cookieCache` disabled). A session authenticates
  the user; it carries no active-workspace state.
- The cookie is `HttpOnly`, `SameSite=Lax`, host-only, with prefix `rmp`, and
  `Secure` in production.
- `BETTER_AUTH_SECRET` must be at least 32 characters and never a documented
  placeholder in production.

## Tenant isolation

- Tenant identity comes from the validated `Host` header, not from a body field.
  An internal proxy may supply `x-tenant-slug` only when `TRUST_TENANT_HEADER`
  is enabled and `x-proxy-secret` matches `TENANT_HEADER_SECRET`.
- Every tenant-scoped query uses `ctx.tenant.id` as `organizationId`.
- The session does not select a workspace. The host is the tenant, and the
  gate is a `Member(organizationId, userId)` row for that tenant.
- Membership, activation, role and subscription are checked after membership
  lookup. Inactive members are denied panel data.
- Invitations are owned by the application. They store the roles to grant, are
  single-use, expire after seven days, must match the signed-in email, and are
  accepted in one transaction that claims the invitation and upserts the member.
- A workspace is capped at 200 members. The limit is enforced on invitation,
  acceptance and staff signup.

## Transport and CSRF

- Helmet sets `default-src 'none'`, frame deny, no sniff, no-referrer and HSTS
  in production.
- CORS uses an explicit `CORS_ORIGINS` allowlist with credentials; never `*`.
- Cookie-authenticated mutations require either `Sec-Fetch-Site: same-origin`
  or an `Origin` matching the request host or an explicitly allowlisted origin.
- Cross-tenant origins are not trusted. A request from tenant A cannot mutate
  tenant B, even though both share the apex domain.
- Workspace creation is apex-origin only.
- Redirect targets are built from validated tenant slugs and only accept
  relative `next` paths.

## Abuse resistance

- Auth, workspace, guest and general rate limits are applied before handlers.
- JSON bodies are limited to 64 KB and must use `application/json`.
- Zod schemas are strict; unknown body fields fail validation.
- Idempotency keys protect waiter orders, payment capture and guest orders.
  Reuse with a different body returns `409 IDEMPOTENCY_CONFLICT`.
- Guest tracking tokens are random, stored as SHA-256, and compared with
  `timingSafeEqual`; the token travels in `x-order-token`.
- Error responses expose stable codes and field messages, never SQL, Prisma
  messages or stack traces.

## Audit and money

- Critical money, stock, table-session, order and last-admin mutations run in
  transactions and write an `AuditLog`; order, kitchen, table, payment and
  service transitions also write `DomainEvent`.
- Manual payments are a ledger: capture cash/card/wallet, refund as a linked
  row, derive `paymentStatus` from net paid, and complete a served order only
  when paid.
- Stock deduction/restore and payment updates run in serializable transactions
  with bounded Prisma conflict mapping (`P2034` → `409 STATE_CONFLICT`).

## Operational requirements

- Set `TRUST_PROXY=true` only behind a reverse proxy that overwrites
  `X-Forwarded-Host`, `X-Forwarded-Proto` and `X-Forwarded-For`.
- Use `TRUST_TENANT_HEADER` only when the proxy sets a shared secret and strips
  client-supplied copies.
- The in-memory rate limiter is per-process. Run one API instance or put a
  shared limiter (Redis/edge firewall) in front before scaling horizontally.
- Rotate the auth secret only with a planned session invalidation.
