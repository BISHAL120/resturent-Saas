# Realtime WebSocket

Push updates for staff dashboards (tenant scope) and one guest order (order
scope) replace polling. The module owns ticket issuance, the upgrade handler,
rooms, heartbeat and fan-out. Business services only call
`publishRealtimeEvent` after their transaction commits.

## Why `ws` instead of socket.io

- The server only needs a plain, typed WebSocket endpoint behind the existing
  Express server. `ws` is the minimal dependency that supports `noServer`
  upgrade handling, `maxPayload`, ping/pong and per-socket backpressure.
- Room membership is a few `Map`s; socket.io's adapter, namespaces, fallbacks
  and client bundle are unused weight for this API.
- Auth is a short-lived signed ticket in the query string, so socket.io's
  handshake middleware does not help. A raw upgrade keeps the trust boundary
  explicit.

## Ticket flow

Cookies cannot authenticate the socket: the browser reaches Next on
`demo.localhost:3000`, Next proxies `/api` to the API on `:4000`, and a direct
WebSocket to `:4000` carries no session cookie. Instead:

1. The client calls `POST /api/v1/realtime/ticket` (staff) or
   `POST /api/v1/realtime/guest-ticket` with `{ reference, guestToken }`
   (guest) through the normal HTTP API.
2. The server derives the scope from the resolved session/member or from
   `guestToken` checked against `guestTokenHash` (same rule as `trackOrder`).
3. The response is a 60-second, single-use HMAC-SHA256 ticket.
4. The client connects to `wsPath` (`/api/v1/realtime/ws`) with `?ticket=...`.
5. The upgrade verifies the signature, origin and nonce before accepting.

The HMAC key is `REALTIME_TICKET_SECRET`, or a domain-separated key derived
from `BETTER_AUTH_SECRET` when unset. Nonces are kept in memory until expiry,
so each ticket can open exactly one connection.

## Scopes and rooms

| Ticket | Claims | Rooms |
| --- | --- | --- |
| staff | `organizationId`, `userId`, `memberId`, `roles` | `tenant:<organizationId>` |
| guest | `organizationId`, `orderId`, `reference` | `order:<orderId>` |

The client cannot change scope from the wire. `{type:"ping"}` is answered with
`{type:"pong"}`; any other message (including subscribe/join attempts) is
ignored.

## Envelope

```json
{
  "id": "uuid",
  "type": "order.status_changed",
  "organizationId": "org_...",
  "branchId": "br_...",
  "entity": { "kind": "order", "id": "ord_..." },
  "payload": { "orderId": "ord_...", "reference": "ORD-4F2A9C", "status": "accepted" },
  "timestamp": "2026-01-01T12:00:00.000Z"
}
```

Payloads contain only ids and statuses already returned to the same role by
REST. Guest tokens, hashes, emails and phone numbers are never published.

## Published events

| Type | Published after |
| --- | --- |
| `order.created` | storefront order placement and waiter order creation |
| `order.status_changed` | accept, cancel, kitchen start/ready, serve item sync |
| `order.payment_status_changed` | manual capture/refund and online verified paid/failed |
| `reservation.created` | guest reservation request |
| `reservation.status_changed` | confirm, seat, cancel (staff and guest) |
| `service_request.created` | guest call-waiter request |
| `service_request.status_changed` | acknowledge and resolve |
| `notification.created` | staff notification rows for order status and service requests |

Order events route to both the tenant room and that order's guest room. Other
events route to the tenant room only.

`inventory.low_stock` is defined but not emitted: there is no existing
low-stock alert hook outside the admin read endpoint, so adding one would mean
changing inventory deduction semantics. It can be wired later from
`deductForOrder` without touching the transport.

## Connection lifecycle

- Server ping every `REALTIME_HEARTBEAT_MS` (default 30s); a missed pong
  terminates the socket.
- `maxPayload` is 16 KB.
- A socket with more than 1 MB buffered is closed instead of dropped silently.
- Caps: `REALTIME_MAX_CONNECTIONS_PER_TENANT` (200) and
  `REALTIME_MAX_CONNECTIONS_PER_IP` (20). Exceeding either rejects the upgrade
  with 429.
- Missing, expired, tampered or reused ticket: 401. Disallowed browser origin:
  403. Unknown upgrade path: socket destroyed.

## Configuration

| Variable | Default | Meaning |
| --- | --- | --- |
| `REALTIME_ENABLED` | `true` | `false` disables upgrades; ticket endpoints return 503 `REALTIME_DISABLED`. |
| `REALTIME_TICKET_SECRET` | empty | Signing key. Empty derives a domain-separated key from `BETTER_AUTH_SECRET`. |
| `REALTIME_TICKET_TTL_SECONDS` | `60` | Ticket lifetime. |
| `REALTIME_MAX_CONNECTIONS_PER_TENANT` | `200` | Per-organization cap. |
| `REALTIME_MAX_CONNECTIONS_PER_IP` | `20` | Per-address cap. |
| `REALTIME_HEARTBEAT_MS` | `30000` | Ping interval. |

`publishRealtimeEvent` is a no-op when the WebSocket server is not attached and
never throws, so unit tests and services that never start the transport are
unaffected.

## Files

- `ticket.ts` — sign/verify/consume single-use tickets.
- `hub.ts` — connections, rooms, caps and fan-out.
- `ws-server.ts` — upgrade handler, heartbeat and graceful close.
- `events.ts` — typed event input and `publishRealtimeEvent`.
- `contracts.ts` / `controller.ts` / `routes.ts` — HTTP ticket endpoints.
