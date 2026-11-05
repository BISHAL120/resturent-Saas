# Security model

## Trust boundaries

| Boundary | Rule |
|---|---|
| Host header | Only the tenant slug is taken from it; the proxy rebuilds the header on every request |
| Session cookie | Better Auth only; never trusted for organization membership |
| Request body | zod `.strict()`; unknown fields rejected; 64 KB cap |
| Client totals | Ignored — the server re-prices from the catalogue |
| Guest order access | Random 32-byte token, SHA-256 hash stored, httpOnly cookie |

## Controls (implemented in `lib/platform`)

| Control | Where |
|---|---|
| Tenant isolation | `lib/platform/auth.ts` + every repository |
| Role matrix, default deny | `canAccess` in `lib/platform/auth.ts` |
| Subscription gate | `resolveApiContext`; Admin exempt |
| CSRF (same-origin mutations) | `assertSameOrigin` |
| Input validation + size caps | `parseWithSchema`, `readJsonBody` |
| Rate limiting | `lib/platform/rate-limit.ts` (swap for Redis when scaling out) |
| Audit + domain events | `lib/platform/audit.ts` |
| Stable error catalogue | `lib/platform/errors.ts` |
| Env fail-closed | `lib/platform/env.ts` + `instrumentation.ts` |
| Security headers | `next.config.ts` (baseline) + `proxy.ts` (report-only nonce CSP) |
| Page authorization | `requirePanel` in `lib/tenant/server.ts` |

## Guarantees that must hold

1. A member of tenant A can never read or mutate tenant B data, even with a valid
   id and a valid session for tenant B.
2. A deactivated member loses access immediately (membership is re-read per request).
3. A non-admin member of a lapsed subscription cannot use role panels; an Admin can,
   so billing can be fixed.
4. The last Admin of a tenant cannot be demoted.
5. A guest cannot read an order without the tracking token for that order.
6. Payment balances are derived from captured payments minus refunds, never from
   client input.
7. Every staff self-signup starts inactive. Only an Admin activation grants panel
   or API data.
8. A staff session is bound to the workspace it signed in on
   (`Session.activeOrganizationId`). A session presented for another tenant is
   rejected and the browser must sign in again.

## Hardening in place

- **CSP**: `proxy.ts` generates a per-request nonce, forwards it to Next via
  `x-nonce` and enforces `Content-Security-Policy` on every response
  (`script-src 'self' 'nonce-…' 'strict-dynamic'`, `frame-ancestors 'none'`,
  `object-src 'none'`). Styles allow `'unsafe-inline'` because Radix sets inline
  style attributes. Playwright asserts that every executable inline script carries
  the nonce and that no CSP violations are logged.
- **Rate limits**: storefront quote 30/min/IP, guest order creation 10/min/IP and
  guest service calls 10/min/IP, enforced by the route wrapper and covered by a
  `429` test.
- **Invitations**: Admin can create, list and revoke pending invitations; roles are
  assigned after acceptance, and email delivery remains provider-dependent.

## Known gaps (tracked)

- Rate limiting is per-process; multi-instance deployments need Redis.
- Invitation and password-reset emails log to the console until a provider is
  configured.