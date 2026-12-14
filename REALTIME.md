# Realtime WebSocket updates

Server-side push for staff panels and for a single guest order. The client no
longer relies on polling while a socket is healthy: staff dashboards receive
tenant-scoped events and the guest order-tracking screen receives events for its
own order only.

- Server: `resto-server/src/modules/realtime/` (`ws` on the existing Node HTTP
  server, HMAC ticket auth, in-memory rooms and heartbeat).
- Client: `resto-client/lib/realtime/` (native `WebSocket`, one connection per
  mounted provider, TanStack Query invalidation on each event).

## Why `ws` and an in-house protocol

- The API only needs one typed JSON endpoint behind the existing Express
  server. `ws` provides `noServer` upgrade handling, `maxPayload`, ping/pong and
  per-socket `bufferedAmount`, which is all the transport uses.
- Room membership is a handful of `Map`s. socket.io's adapter, namespaces,
  fallbacks and client bundle would be unused weight.
- Authentication is a short-lived signed ticket in the query string, not a
  cookie or a socket.io handshake middleware, so a raw upgrade keeps the trust
  boundary explicit: check path → check origin → consume ticket → check caps →
  upgrade.
- Native `WebSocket` needs no client library, so the browser bundle stays small.

## Architecture

```
Browser (Next.js, e.g. http://demo.localhost:3000)
  │
  │  1. POST /api/v1/realtime/ticket        (staff, session cookie)
  │     POST /api/v1/realtime/guest-ticket  (guest, {reference, guestToken})
  ▼
Next.js /api/* route proxy ──── HTTP ────▶ Express API (:4000)
  │                                            │ verify session / guest token
  │◀──────────── JSON {ticket, expiresAt, wsPath}
  │
  │  2. WebSocket ws(s)://<api-host>/api/v1/realtime/ws?ticket=...
  ▼     (direct to Express — bypasses the Next proxy, carries no cookies)
Node HTTP server "upgrade" listener
  ├─ path must be /api/v1/realtime/ws        (else socket destroyed)
  ├─ Origin allowlist                         (else 403)
  ├─ consume single-use ticket                (else 401)
  ├─ per-tenant / per-IP connection caps      (else 429)
  └─ ws.handleUpgrade → hub room
        staff → tenant:<organizationId>
        guest → order:<orderId>
```

The socket cannot reuse the browser session: the browser is on the Next origin
(`:3000`), while the socket connects directly to the API (`:4000`), so no auth
cookie is attached. The ticket bridges that gap.

## Protocol

### Ticket endpoints

Both are ordinary JSON POSTs, proxied through Next like every other API call.

| Endpoint | Auth | Body | Rate limit |
| --- | --- | --- | --- |
| `POST /api/v1/realtime/ticket` | staff session (Admin, Manager, Waiter, Kitchen) | none | 60 / minute |
| `POST /api/v1/realtime/guest-ticket` | order tracking token | `{ "reference": "ORD-4F2A9C", "guestToken": "..." }` | 20 / minute |

Success (HTTP 200, standard API envelope):

```json
{
  "success": true,
  "data": {
    "ticket": "<base64url(payload)>.<base64url(hmac)>",
    "expiresAt": "2026-01-01T12:01:00.000Z",
    "wsPath": "/api/v1/realtime/ws"
  }
}
```

- Scope is derived server-side and is never accepted from the client: staff
  claims come from the resolved session/member (`organizationId`, `userId`,
  `memberId`, `roles`); guest claims come from the order looked up by
  tenant + `reference` after the `guestToken` matches the stored
  `guestTokenHash` (same rule as `trackOrder`). A bad reference or token returns
  `404 NOT_FOUND`.
- Ticket format: `base64url(payload) + "." + base64url(HMAC-SHA256(payload))`. Payload
  is `{ v:1, kind, ...claims, nonce, exp }` with `exp` in epoch seconds.
- Lifetime: `REALTIME_TICKET_TTL_SECONDS` (default **60s**, clamped 10–300).
- Single use: the nonce is stored in-process until `exp`; the first successful
  upgrade consumes it and any later reuse returns `401`.
- Signing key: `REALTIME_TICKET_SECRET`, or a domain-separated key derived from
  `BETTER_AUTH_SECRET` (`HMAC-SHA256(BETTER_AUTH_SECRET, "resto:realtime-ticket:v1")`)
  when the variable is empty.
- When `REALTIME_ENABLED=false`, both endpoints return `503 REALTIME_DISABLED`.

### WebSocket upgrade

- Path is exactly `/api/v1/realtime/ws`; anything else is destroyed without an
  HTTP response.
- Browser origin is checked with the same allowlist as the HTTP API:
  `Origin` must be `http`/`https` and either an exact `CORS_ORIGINS` /
  `TRUSTED_ORIGINS` entry or a host equal to / subdomain of `ROOT_DOMAIN`.
  A present-but-disallowed origin gets `403 FORBIDDEN`. A missing `Origin`
  header (non-browser client) is allowed, but a valid ticket is still required.
- Missing, expired, tampered or already-used ticket → `401 UNAUTHENTICATED`.
- Tenant or IP connection cap exceeded → `429 RATE_LIMITED`.
- Inbound frames are capped at 16 KB (`maxPayload`).
- On success the server immediately sends:

```json
{ "type": "realtime.connected", "scope": "staff", "timestamp": "2026-01-01T12:00:00.000Z" }
```

### Keepalive

- Server-side WebSocket ping every `REALTIME_HEARTBEAT_MS` (default 30s); each
  pong marks the socket alive. A socket with no pong at the next tick is
  terminated.
- The application protocol also accepts `{"type":"ping"}` and replies
  `{"type":"pong","timestamp":"..."}`. The shipped client does not send
  application pings; it relies on the server's WebSocket pings (browsers answer
  pong frames automatically).
- Any other client message — subscribe, join, room changes — is ignored. Scope
  and rooms are fixed by the ticket claims.

### Event envelope

Every pushed event has the same shape:

```json
{
  "id": "3f1c2a9e-6b0d-4d7e-9a1c-2f5b8e7d4a10",
  "type": "order.status_changed",
  "organizationId": "org_123",
  "branchId": "br_123",
  "entity": { "kind": "order", "id": "ord_123" },
  "payload": { "orderId": "ord_123", "reference": "ORD-4F2A9C", "status": "accepted" },
  "timestamp": "2026-01-01T12:00:00.000Z"
}
```

- `id` is a fresh UUID per event; `timestamp` is ISO-8601.
- `branchId` is omitted when the publisher does not supply one.
- The client validates type, entity kind, timestamp and payload shape, and
  drops anything malformed. It never trusts payload values for state.

## Events

| Type | Emitted after | Recipients | `payload` keys |
| --- | --- | --- | --- |
| `order.created` | storefront order placement, waiter-created order | tenant room **and** the order room | `orderId`, `reference`, `status`, `channel`, `totalMinor`, `currency`, `deliveryStatus`, `deliveryFeeMinor` |
| `order.status_changed` | accept, cancel, kitchen start (`preparing`), kitchen ready (`ready`), serve-item status sync, delivery dispatch/delivery | tenant room **and** the order room | `orderId`, `reference`, `status`, `deliveryStatus`, `deliveryAssigneeName` |
| `delivery.updated` | courier assign/reassign, out for delivery, delivered | tenant room **and** the order room | `orderId`, `reference`, `status`, `deliveryStatus`, `deliveryAssigneeName` |
| `order.payment_status_changed` | manual payment capture, refund, online payment verified/failed | tenant room **and** the order room | `orderId`, `reference`, `paymentStatus`, plus `source: "manual" \| "refund"` or `provider` + `attemptStatus` |
| `reservation.created` | guest reservation request | tenant room only | `reservationId`, `status`, `partySize`, `reservationAt` (ISO) |
| `reservation.status_changed` | staff confirm / seat / cancel, guest cancel | tenant room only | `reservationId`, `status` |
| `service_request.created` | guest call-waiter request | tenant room only | `requestId`, `type`, `status`, `tableId`, `orderId` |
| `service_request.status_changed` | acknowledge, resolve | tenant room only | `requestId`, `status` |
| `notification.created` | staff notification row for order status or service request | tenant room only | `notificationId`, `notificationType`, `entityType`, `entityId` |
| `inventory.low_stock` | **not emitted** — defined in the contract only | — | — |

Routing rule: an event whose `entity.kind` is `"order"` is delivered to the
publishing tenant's room and to that order's room. Every other event goes to
the tenant room only. Consequently the guest order socket receives order
events (status and payment) but never reservations, service requests or staff
notifications. The guest reservations list has no realtime channel and refreshes
on normal navigation or mutation, not from a socket.

`inventory.low_stock` exists so a future low-stock hook can publish without a
transport change; there is no emitter today.

## Auth and security model

- **No unauthenticated sockets.** The upgrade requires a valid, unexpired ticket
  whose nonce has not been used. There is no anonymous or read-only mode.
- **Server-derived scope.** The client cannot request a scope, join a room or
  widen visibility. `roomsForClaims` maps staff → `tenant:<org>` and guest →
  `order:<orderId>`; other messages are ignored.
- **Cross-tenant isolation.** Staff sockets only join their own organization's
  room, and fan-out targets `tenant:<envelope.organizationId>` (the publishing
  service passes the tenant from its request context). A guest socket joins one
  order room and can never join a tenant room; a staff socket never joins an
  order room.
- **Guest access is own-order only.** Guest claims come from the order resolved
  by `reference` *and* a matching tracking token hash. Possession of another
  order's reference is not enough.
- **Ticket replay and expiry.** Signatures are compared in constant time, `exp`
  is enforced, and the nonce is consumed atomically per process, so a captured
  ticket opens at most one connection within its 60-second window. Keep ticket
  URLs out of logs and proxy traces.
- **Origin gate.** Browsers must present an allowed `Origin`; see the upgrade
  rules above.
- **Connection caps.** `REALTIME_MAX_CONNECTIONS_PER_TENANT` (200) and
  `REALTIME_MAX_CONNECTIONS_PER_IP` (20) are checked before the upgrade and
  rejected with `429`; counts are maintained as sockets join and leave.
- **Backpressure.** If a socket has more than 1 MB buffered, it is removed from
  its rooms and closed with code `1011` ("slow consumer") rather than consuming
  memory silently.
- **Payload minimisation.** Envelopes carry only ids, statuses and totals that
  the same role already receives from REST. They never contain guest tracking
  tokens, token hashes, emails, phone numbers, payment credentials or full
  order contents.

## Client behavior

### Mounting

- `StaffRealtimeProvider` wraps the admin, manager, waiter and kitchen layouts,
  one instance per mounted layout. It opens one staff socket and always enables
  it.
- `GuestRealtime` is rendered by the order-tracking screen with the order
  reference and the locally stored tracking token. It is enabled only when both
  exist, so anonymous visitors never attempt a connection.
- Each provider owns exactly one `RealtimeConnection`. Cleanup closes the socket
  and cancels timers, so a late ticket response cannot open a socket after
  unmount, and overlapping reconnect attempts are suppressed.

### Event → query invalidation

There is no client-side cache merging. On each valid envelope the client
invalidates the TanStack Query prefixes for the event type, filtered to the
connection's scope (`staff` or `guest`). REST remains the source of truth.

| Event | Invalidated query roots |
| --- | --- |
| `order.*` | `["admin","orders"]`, `["admin","kds"]`, `["kitchen","tickets"]`, `["manager","orders"]`, `["manager","order"]`, `["manager","floor"]`, `["manager","payments"]`, `["waiter","floor"]`, `["waiter","table"]`, `["waiter","session-orders"]`, `["waiter","payments"]`, `["guest","order"]`, `["guest","history"]` |
| `reservation.*` | `["admin","reservations"]`, `["admin","tables"]`, `["guest","reservations"]` |
| `service_request.*` | `["admin","service-requests"]`, `["manager","service-requests"]`, `["waiter","service-requests"]` |
| `notification.created` | `["staff","notifications"]` |
| `inventory.low_stock` | `["admin","inventory"]` |

Prefixes outside the connection scope are filtered out, so the staff socket
never invalidates `guest` queries and vice versa.

### Reconnect and resync

- Every attempt requests a **fresh** ticket before opening the socket; tickets
  are never cached or reused.
- Failures back off exponentially with jitter:
  `min(30s, 1s · 2^attempt) × random(0.5–1.0)`. The attempt counter resets on a
  successful open.
- A denied ticket is not retried quickly. Staff `401`/`403` and guest `404`
  pause reconnection for 60 seconds; a pathname change retries immediately
  (for example after signing in again in another tab).
- On the first successful connect the client does nothing extra. On every
  later successful connect it invalidates **all** query prefixes for its scope,
  resynchronising anything that changed while offline.

### Polling fallback

`usePollingInterval(ms, scope)` returns `false` while at least one socket for
that scope is open and the caller's interval otherwise. Polling therefore stops
when realtime is healthy and resumes automatically when it is down:

| Screen | Fallback interval |
| --- | --- |
| kitchen tickets / KDS | 5s |
| admin orders, KDS, service requests | 10s |
| manager orders, floor, payments, service requests | 10–15s |
| waiter floor, table, session orders, service requests | 10–15s |
| staff notifications | 15s |
| guest tracked order | 15s (`guest` scope) |

Payment-return polling is intentionally unchanged and independent of the
socket: after returning from a hosted checkout, `useOnlinePaymentStatus` polls
the attempt every 3 seconds while the status is non-terminal, bounded by the
2-minute return window in the tracking screen. The socket accelerates normal
order updates; it does not replace that bounded payment confirmation loop.

## Environment variables

### Server (`resto-server/.env`)

| Variable | Default | Meaning |
| --- | --- | --- |
| `REALTIME_ENABLED` | `true` | `false` skips the upgrade listener and makes ticket endpoints return `503 REALTIME_DISABLED`. |
| `REALTIME_TICKET_SECRET` | empty | Ticket signing key. Empty derives a domain-separated key from `BETTER_AUTH_SECRET`. |
| `REALTIME_TICKET_TTL_SECONDS` | `60` | Ticket lifetime in seconds (10–300). |
| `REALTIME_MAX_CONNECTIONS_PER_TENANT` | `200` | Concurrent sockets per organization. |
| `REALTIME_MAX_CONNECTIONS_PER_IP` | `20` | Concurrent sockets per remote address. |
| `REALTIME_HEARTBEAT_MS` | `30000` | WebSocket ping interval (1000–600000). |

### Client (`resto-client/.env`)

| Variable | Default | Meaning |
| --- | --- | --- |
| `NEXT_PUBLIC_REALTIME_WS_URL` | empty | Full `ws://` / `wss://` base. Empty derives: `localhost` / `*.localhost` → `ws://<host>:4000`, any other host → `wss://<host>`. The ticket's `wsPath` and the `?ticket=` query are appended. |

## Local development

With the standard setup (Next on `:3000`, API on `:4000`, tenant
`demo.localhost`):

| Piece | Value |
| --- | --- |
| Client | `http://demo.localhost:3000` |
| Ticket call | `http://demo.localhost:3000/api/v1/realtime/...` (Next proxy → API) |
| Derived socket base | `ws://demo.localhost:4000` |
| Socket URL | `ws://demo.localhost:4000/api/v1/realtime/ws?ticket=...` |
| Server port | `4000` |

`demo.localhost:3000` passes the origin check because it is a subdomain of
`ROOT_DOMAIN=localhost:3000` (and `TRUSTED_ORIGINS` includes the localhost
pattern). No `NEXT_PUBLIC_REALTIME_WS_URL` is needed.

Verify with two browser windows:

1. Open the staff panel (e.g. `http://demo.localhost:3000/kitchen` or
   `/admin`) and sign in as a demo staff user.
2. In a second window open `http://demo.localhost:3000`, place an order, and
   land on the order-tracking page. The kitchen/admin order lists update
   without a refresh (guest `order.created` → tenant room).
3. In the staff window accept the order. The guest tracking page flips to
   `accepted` without a refresh (accept publishes `order.status_changed` to the
   order room).

To confirm the transport, look for the browser WebSocket entry to
`ws://demo.localhost:4000/api/v1/realtime/ws?ticket=…` and the
`{"type":"realtime.connected","scope":...}` frame. Stop the API and watch the
status drop and polling resume; restart it and the socket reconnects with a new
ticket.

## Production notes

- **TLS:** serve the socket over `wss://`. The default derivation assumes the
  same hostname terminates TLS and reverse-proxies `/api/v1/realtime/ws` to the
  API. If the API lives on another host, set `NEXT_PUBLIC_REALTIME_WS_URL`
  explicitly (e.g. `wss://api.example.com`).
- **Reverse proxy:** forward the upgrade for that path — pass `Upgrade` and
  `Connection: upgrade`, do not buffer, and set idle/read timeouts above
  `REALTIME_HEARTBEAT_MS` (nginx: `proxy_http_version 1.1`,
  `proxy_set_header Upgrade $http_upgrade`, `proxy_set_header Connection
  "upgrade"`, `proxy_read_timeout` ≥ 60s). The origin allowlist still runs in
  the API, so the proxy must preserve the browser `Origin` header.
- **Single instance:** rooms, per-tenant/IP counts and the used-nonce store are
  all in-process. One API instance is correct today; a restart drops every
  socket and clients reconnect with fresh tickets.
- **Multiple instances:** the current hub only fans out within the process that
  published. To scale out, either pin clients to an instance with sticky
  sessions (ticket issuance and the socket must land on the same instance) or
  add a shared transport: a Redis pub/sub adapter for `publish` plus a shared
  nonce store so a ticket cannot be replayed on another instance. Every
  instance must share the same ticket secret.
- **Secret rotation:** all instances must use the same
  `REALTIME_TICKET_SECRET` (or the same `BETTER_AUTH_SECRET` when it is empty).
  Tickets live at most 60 seconds, so rotate during low traffic and deploy the
  new value everywhere; sockets already open stay connected, and reconnects
  simply mint new tickets. Changing `BETTER_AUTH_SECRET` also rotates the
  derived key.

## Troubleshooting

| Symptom | Likely cause | Fix |
| --- | --- | --- |
| Upgrade `401 UNAUTHENTICATED` | Ticket missing, expired, reused, or signed with a different secret; clock skew. | Request a fresh ticket per attempt (the client does), keep secrets identical across instances, keep server clocks in sync. |
| Upgrade `403 FORBIDDEN` | Browser `Origin` not allowed. | Add the exact origin to `TRUSTED_ORIGINS`, or ensure it equals / is a subdomain of `ROOT_DOMAIN`. |
| Upgrade `429 RATE_LIMITED` | Tenant or IP cap reached. | Raise `REALTIME_MAX_CONNECTIONS_PER_TENANT` / `..._PER_IP`, or investigate leaked sockets. |
| Ticket endpoint `404` (guest) | Wrong reference or tracking token. | Use the token returned at order creation; ensure the tenant host matches. |
| Ticket endpoint `503 REALTIME_DISABLED` | `REALTIME_ENABLED=false`. | Set it to `true` (or `1`) and restart the API. |
| Socket connects then drops repeatedly | Proxy not forwarding upgrades, or heartbeat interval shorter than proxy idle timeout. | Fix proxy upgrade headers/timeouts; keep `REALTIME_HEARTBEAT_MS` below the proxy idle timeout. |
| UI updates only every few seconds | Socket is down; polling fallback is active by design. | Check the browser WebSocket entry and the upgrade errors above. |
| Socket connected but no events | Publishing instance is not the socket's instance (multi-instance), or the mutation did not commit / call the publisher. | Use sticky sessions or a shared pub/sub adapter; verify the service publishes after its transaction. |

With `REALTIME_ENABLED=false`, ticket calls return `503`, the client treats it
as a transient failure (only `401`/`403`/guest `404` pause retries), keeps
backing off and reconnecting, and every screen continues to work through its
polling fallback.
