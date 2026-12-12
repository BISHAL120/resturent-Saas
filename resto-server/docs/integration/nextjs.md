# Connecting the Next.js client

The API is server-first: tenant identity comes from `Host` and Better Auth
cookies are host-only. Keep browser API calls same-origin.

## Recommended shape

Proxy `/api/*` from the Next.js host to Express, preserving the original host
and protocol:

```ts
// next.config.ts (client app)
async rewrites() {
  return [
    {
      source: "/api/:path*",
      destination: `${process.env.EXPRESS_API_URL}/api/:path*`,
    },
  ]
}
```

The proxy must forward:

- `Host` (or `X-Forwarded-Host` with `TRUST_PROXY=true`)
- `X-Forwarded-Proto`
- `Origin`
- `Cookie` and `Set-Cookie`
- `Idempotency-Key`, `x-order-token`, `x-request-id`

Set on the Express server:

```env
TRUST_PROXY=true
BETTER_AUTH_URL=https://app.example.com
ROOT_DOMAIN=example.com
CORS_ORIGINS=https://app.example.com
TRUSTED_ORIGINS=https://app.example.com
COOKIE_SECURE=true
```

## Why not a separate api. subdomain

`api.example.com` is a different host from `acme.example.com`. A host-only
session cookie set on the API host is not sent to the tenant subdomain, so the
frontend cannot share the tenant session. Either:

1. keep the API behind a same-origin rewrite on each tenant host, or
2. redesign the client to send a tenant signal and move to domain cookies,
   which weakens the current tenant isolation model.

The second option is intentionally out of scope for this server.

## Auth endpoints

Better Auth is mounted at `/api/auth/*`; the frontend should keep using its
existing Better Auth client, pointed at the same origin. The custom endpoints
are:

- `POST /api/workspaces` (apex origin)
- `GET /api/auth/force-signout`
- `POST /api/v1/auth/staff-signup` (tenant host)
- `POST /api/v1/invitations/:invitationId/accept` (tenant host)
- `GET /api/v1/context`
- `GET /api/health`

Better Auth's organization endpoints are not mounted. Member and invitation
management lives under `/api/v1/admin/*` and the accept endpoint above.
Invitation links must open on the tenant host (`{slug}.{ROOT_DOMAIN}`), because
the host is what selects the workspace; the apex host has no tenant.

## Envelope

Use the existing `{ success, data }` / `{ success, error }` client. The tenant is
the host and membership is the only tenant gate, so choosing a workspace means
navigating to its host. There is no active-organization switch to perform.
