# Table QR ordering

Every table can carry a printed QR code that opens the guest storefront with
that table already bound. The code is a signed credential, not a database row
lookup: it cannot be guessed or edited, and staff can invalidate every printed
copy with one click.

- Server: `resto-server/src/modules/qr-tokens/` (HMAC-SHA256 token, admin
  rotate/revoke, public resolution, order-time verification).
- Client: scan route `app/tenant/[slug]/t/[token]/page.tsx`, binding helpers in
  `lib/table-binding.ts`, admin panel in `components/admin/tables-live.tsx`.
- Prisma: `Table.qrTokenVersion` (rotation counter) and `Table.qrRevokedAt`
  (soft disable).

## Token format

```
base64url(payload) + "." + base64url(HMAC-SHA256(body))
```

Payload:

```json
{
  "v": 1,
  "kind": "qr_table",
  "organizationId": "org_123",
  "branchId": "br_123",
  "tableId": "tbl_123",
  "version": 2,
  "issuedAt": 1767225600
}
```

- `version` is the table's `qrTokenVersion` at issue time. Rotating bumps the
  column, so every older token fails verification against the database.
- `issuedAt` is epoch seconds.
- Printed codes have **no expiry** by default — a label on a table should keep
  working for years. Set `QR_TOKEN_TTL_DAYS` to a positive number to add an
  `exp` claim (epoch seconds); expired tokens are rejected like tampered ones.
- Signatures are compared in constant time (`timingSafeEqual`).

## URL format

```
https://<slug>.<ROOT_DOMAIN>/t/<token>
```

`ROOT_DOMAIN` is the public apex the API already uses for tenant hosts
(`localhost:3000` in development, `example.com` in production). The client's
`proxy.ts` rewrites `/<slug host>/t/<token>` to
`/tenant/<slug>/t/<token>`, so the scan route lives under the existing tenant
tree and no new subdomain or apex route is needed. The server builds the URL
with `tenantUrl(slug, "/t/" + token)`; the exact same string is returned by the
admin API and encoded into the QR image.

## Guest flow

1. The guest scans the printed code and lands on `/t/<token>`.
2. The page calls `GET /api/v1/public/qr/<token>` through the normal Next `/api`
   proxy (so the tenant host is preserved).
3. On success the page stores the binding **per tenant** in `sessionStorage`
   (`rmp-guest-table-v2:<slug>`) and redirects to the menu. The storefront shows
   a `Table T1 · QR verified` chip.
4. Dine-in checkout inherits the bound table and sends both `tableId` and
   `qrToken` when placing the order. The API verifies the token again at order
   creation, so a guest cannot change `tableId` to another table while reusing
   the token.
5. Invalid, tampered, revoked or rotated codes show a friendly error and are
   **never** bound.

Legacy `?table=<id>` links keep working: they store a token-less binding and
order placement behaves exactly as before (manual table selection, no token).

## Admin flow

`Admin → Tables` adds a **QR** button to every table. The panel shows the
current token URL, version and status, and offers:

| Action | Effect |
| --- | --- |
| **Print** | Opens the browser print dialog with a print-only view: table label, QR image, instructions and the URL. All other UI is hidden by the `@media print` rules in `app/globals.css`. |
| **Rotate** | `POST /api/v1/admin/tables/:tableId/qr` bumps `qrTokenVersion`, clears `qrRevokedAt`, writes an audit row (`table.qr_rotated`) and returns the new token/URL. Every previously printed code stops resolving immediately. |
| **Revoke** | `POST /api/v1/admin/tables/:tableId/qr/revoke` sets `qrRevokedAt`, writes `table.qr_revoked` and returns `status: "revoked"`. Rotating re-enables the table with a fresh version. |

All three admin routes require the `Admin` role via the existing tenant/RBAC
middleware. `GET /api/v1/admin/tables/:tableId/qr` returns the current token
even before the first rotation (version 1), so the panel can render a code as
soon as a table exists.

## API

| Method | Path | Auth | Notes |
| --- | --- | --- | --- |
| `GET` | `/api/v1/admin/tables/:tableId/qr` | Admin | Current `{tableId, version, status, token, url, revokedAt, ttlDays}` |
| `POST` | `/api/v1/admin/tables/:tableId/qr` | Admin | Generate/rotate; bumps version and un-revokes |
| `POST` | `/api/v1/admin/tables/:tableId/qr/revoke` | Admin | Revokes the current token |
| `GET` | `/api/v1/public/qr/:token` | Guest (tenant host) | Resolves to `{organization, branch, table}` |

The public resolver is rate-limited like the other guest endpoints
(`GUEST_QR_RATE_LIMIT`, default 60/minute per IP).

### Resolution outcomes

| Case | Status | Code |
| --- | --- | --- |
| Valid, active, same tenant as the host | 200 | — |
| Tampered signature, unknown table, or token from another tenant | 404 | `NOT_FOUND` |
| Revoked (`qrRevokedAt` set) or rotated (version mismatch) | 410 | `GONE` |
| Too many scans | 429 | `RATE_LIMITED` |

Resolution always queries the table by `(id, organizationId)` from the signed
claims combined with the host tenant. A token minted for workspace A is never
accepted on workspace B's host, and a record from another tenant is never read.

## Why the QR image is client-rendered

The client already ships `qrcode.react` (it was an existing dependency), so the
admin panel renders an SVG `QRCodeSVG` from the URL returned by the API. This
keeps the server free of an image/encoding dependency and avoids an extra
binary endpoint; the QR image is presentation only and carries no authority
beyond the signed token string.

## Environment

### Server (`resto-server/.env`)

| Variable | Default | Meaning |
| --- | --- | --- |
| `QR_TOKEN_SECRET` | empty | Token signing key. Empty derives `HMAC-SHA256(BETTER_AUTH_SECRET, "resto:qr-table-token:v1")`, mirroring the realtime ticket pattern. Every API instance must share the same value. |
| `QR_TOKEN_TTL_DAYS` | `0` | `0` keeps printed codes valid indefinitely. A positive value adds an `exp` claim in days. |
| `GUEST_QR_RATE_LIMIT` | `60` | Public token resolutions per IP per minute. |

Rotating `QR_TOKEN_SECRET` (or `BETTER_AUTH_SECRET` when the QR secret is
empty) invalidates every printed code across all tables at once — reprint after
a secret rotation.

## Verification

```sh
cd resto-server
DATABASE_URL=postgresql://resto:resto@localhost:5434/resto_test pnpm db:deploy
pnpm vitest run tests/unit/qr-token.test.ts tests/http/qr-tokens.test.ts

cd ../resto-client
pnpm test:unit
```

The server suite covers signing, tamper rejection, rotation, revocation,
cross-tenant rejection, admin auth and order-time table/token mismatch. The
client suite covers tenant-scoped binding storage and ignores malformed
bindings.
