# Platform API

Generated from route contracts. Do not edit by hand - run `pnpm docs:api`.

All responses use the envelope documented in [README.md](README.md).

### POST /api/v1/auth/staff-signup

Request staff access to a workspace; the member starts inactive.

| Property | Value |
|---|---|
| Auth | Guest (tenant host, no session) |
| Success status | 201 |
| Rate limit | 5 per 60000 ms |

**Request body** (application/json)

| field | type | required | constraints |
|---|---|---|---|
| name | string | yes | min 1, max 100 |
| email | string | yes | max 200 |
| password | string | yes | min 8, max 128 |
| role | enum(Waiter, Kitchen) | yes |  |

**Success response**

    {"success":true,"data":{}}

**Errors**

| status | code | when |
|---|---|---|
| 400 | VALIDATION_ERROR | see [error catalogue](../errors.md) |
| 403 | FORBIDDEN | see [error catalogue](../errors.md) |
| 409 | DUPLICATE | see [error catalogue](../errors.md) |
| 409 | STATE_CONFLICT | see [error catalogue](../errors.md) |
| 404 | TENANT_NOT_FOUND | see [error catalogue](../errors.md) |

---

### POST /api/v1/invitations/[invitationId]/accept

Accept a workspace invitation and receive its roles.

| Property | Value |
|---|---|
| Auth | Authenticated session |
| Success status | 200 |
| Rate limit | 10 per 60000 ms |

**Path parameters**

| field | type | required | constraints |
|---|---|---|---|
| invitationId | string | yes | min 1, max 64 |

**Success response**

    {"success":true,"data":{"id":"mem_01HX","userId":"usr_01HX","name":"Riley Davis","email":"riley@acme.test","role":"member","roles":["Manager"],"isActive":true,"createdAt":"2026-01-01T00:00:00.000Z"}}

**Errors**

| status | code | when |
|---|---|---|
| 401 | UNAUTHENTICATED | see [error catalogue](../errors.md) |
| 403 | FORBIDDEN | see [error catalogue](../errors.md) |
| 404 | NOT_FOUND | see [error catalogue](../errors.md) |
| 409 | STATE_CONFLICT | see [error catalogue](../errors.md) |
| 404 | TENANT_NOT_FOUND | see [error catalogue](../errors.md) |

---

### GET /api/v1/payments/return/uddoktapay

UddoktaPay GET return target: verify the invoice, then redirect to the billing page.

| Property | Value |
|---|---|
| Auth | Public |
| Success status | 200 |
| Rate limit | 240 per 60000 ms |

**Success response**

    {"success":true,"data":{}}

**Errors**

| status | code | when |
|---|---|---|
| 400 | VALIDATION_ERROR | see [error catalogue](../errors.md) |
| 404 | NOT_FOUND | see [error catalogue](../errors.md) |
| 429 | RATE_LIMITED | see [error catalogue](../errors.md) |

---

### POST /api/v1/payments/return/uddoktapay

UddoktaPay POST return target: verify the invoice, then redirect to the billing page.

| Property | Value |
|---|---|
| Auth | Public |
| Success status | 200 |
| Rate limit | 240 per 60000 ms |

**Success response**

    {"success":true,"data":{}}

**Errors**

| status | code | when |
|---|---|---|
| 400 | VALIDATION_ERROR | see [error catalogue](../errors.md) |
| 404 | NOT_FOUND | see [error catalogue](../errors.md) |
| 429 | RATE_LIMITED | see [error catalogue](../errors.md) |

---

### POST /api/v1/payments/webhooks/paddle

Paddle subscription webhook (raw body, HMAC verified, idempotent).

| Property | Value |
|---|---|
| Auth | Public |
| Success status | 200 |
| Rate limit | 240 per 60000 ms |

**Headers**

| header | requirement |
|---|---|
| Paddle-Signature | required; ts=<unix>;h1=<hex HMAC-SHA256> |

**Success response**

    {"success":true,"data":{}}

**Errors**

| status | code | when |
|---|---|---|
| 400 | VALIDATION_ERROR | see [error catalogue](../errors.md) |
| 429 | RATE_LIMITED | see [error catalogue](../errors.md) |

---

### POST /api/v1/payments/webhooks/uddoktapay

UddoktaPay billing callback (JSON or form). Triggers a server-side verify call; never pays from the payload alone.

| Property | Value |
|---|---|
| Auth | Public |
| Success status | 200 |
| Rate limit | 240 per 60000 ms |

**Success response**

    {"success":true,"data":{}}

**Errors**

| status | code | when |
|---|---|---|
| 400 | VALIDATION_ERROR | see [error catalogue](../errors.md) |
| 429 | RATE_LIMITED | see [error catalogue](../errors.md) |

---

### GET /api/v1/public/qr/[token]

Resolve a scanned table QR token to its workspace, branch and table.

| Property | Value |
|---|---|
| Auth | Guest (tenant host, no session) |
| Success status | 200 |
| Rate limit | 60 per 60000 ms |

**Path parameters**

| field | type | required | constraints |
|---|---|---|---|
| token | string | yes | min 1, max 2048 |

**Success response**

    {"success":true,"data":{"organization":{"slug":"demo","name":"Demo Bistro"},"branch":{"id":"br_01HX","name":"Demo Bistro — Main Branch"},"table":{"id":"tbl_01HX","label":"T1","zone":"Main","seats":2}}}

**Errors**

| status | code | when |
|---|---|---|
| 404 | TENANT_NOT_FOUND | see [error catalogue](../errors.md) |
| 404 | NOT_FOUND | see [error catalogue](../errors.md) |
| 410 | GONE | see [error catalogue](../errors.md) |
| 429 | RATE_LIMITED | see [error catalogue](../errors.md) |

---

### POST /api/v1/realtime/guest-ticket

Issue a short-lived, single-use WebSocket ticket scoped to one guest order.

| Property | Value |
|---|---|
| Auth | Guest (tenant host, no session) |
| Success status | 200 |
| Rate limit | 20 per 60000 ms |

**Request body** (application/json)

| field | type | required | constraints |
|---|---|---|---|
| reference | string | yes | min 1, max 40 |
| guestToken | string | no | max 200 |

**Example request**

    {"reference":"ORD-4F2A9C","guestToken":"the tracking token returned at order creation"}

**Success response**

    {"success":true,"data":{"ticket":"eyJ2IjoxLCJraW5kIjoiZ3Vlc3QiLC...","expiresAt":"2026-01-01T12:01:00.000Z","wsPath":"/api/v1/realtime/ws"}}

**Errors**

| status | code | when |
|---|---|---|
| 404 | TENANT_NOT_FOUND | see [error catalogue](../errors.md) |
| 404 | NOT_FOUND | see [error catalogue](../errors.md) |
| 400 | VALIDATION_ERROR | see [error catalogue](../errors.md) |
| 503 | REALTIME_DISABLED | see [error catalogue](../errors.md) |

---

### POST /api/v1/realtime/ticket

Issue a short-lived, single-use WebSocket ticket for a staff member.

| Property | Value |
|---|---|
| Auth | Admin or Manager or Waiter or Kitchen |
| Success status | 200 |
| Rate limit | 60 per 60000 ms |

**Success response**

    {"success":true,"data":{"ticket":"eyJ2IjoxLCJraW5kIjoic3RhZmYiLC...","expiresAt":"2026-01-01T12:01:00.000Z","wsPath":"/api/v1/realtime/ws"}}

**Errors**

| status | code | when |
|---|---|---|
| 401 | UNAUTHENTICATED | see [error catalogue](../errors.md) |
| 403 | FORBIDDEN | see [error catalogue](../errors.md) |
| 403 | SUBSCRIPTION_INACTIVE | see [error catalogue](../errors.md) |
| 404 | TENANT_NOT_FOUND | see [error catalogue](../errors.md) |
| 503 | REALTIME_DISABLED | see [error catalogue](../errors.md) |

---

### GET /api/v1/staff/notifications

List in-app notifications for the workspace, newest first.

| Property | Value |
|---|---|
| Auth | Admin or Manager or Waiter or Kitchen |
| Success status | 200 |
| Rate limit | default |

**Query parameters**

| field | type | required | constraints |
|---|---|---|---|
| unread | enum(true, false) | no |  |
| limit | integer | no | min 1, max 100 |

**Success response**

    {"success":true,"data":[{"id":"ntf_01HX","type":"order_status","title":"Order ready · ORD-4F2A9C","body":"Table T4","entityType":"Order","entityId":"ord_01HX","orderId":"ord_01HX","readAt":null,"createdAt":"2026-01-01T12:00:00.000Z"}]}

**Errors**

| status | code | when |
|---|---|---|
| 401 | UNAUTHENTICATED | see [error catalogue](../errors.md) |
| 403 | FORBIDDEN | see [error catalogue](../errors.md) |
| 404 | TENANT_NOT_FOUND | see [error catalogue](../errors.md) |

---

### POST /api/v1/staff/notifications/[notificationId]/read

Mark one notification as read.

| Property | Value |
|---|---|
| Auth | Admin or Manager or Waiter or Kitchen |
| Success status | 200 |
| Rate limit | default |

**Path parameters**

| field | type | required | constraints |
|---|---|---|---|
| notificationId | string | yes | min 1, max 64 |

**Success response**

    {"success":true,"data":{}}

**Errors**

| status | code | when |
|---|---|---|
| 401 | UNAUTHENTICATED | see [error catalogue](../errors.md) |
| 403 | FORBIDDEN | see [error catalogue](../errors.md) |
| 404 | TENANT_NOT_FOUND | see [error catalogue](../errors.md) |
| 404 | NOT_FOUND | see [error catalogue](../errors.md) |

---

### POST /api/v1/staff/notifications/read-all

Mark every notification in the workspace as read.

| Property | Value |
|---|---|
| Auth | Admin or Manager or Waiter or Kitchen |
| Success status | 200 |
| Rate limit | default |

**Success response**

    {"success":true,"data":{}}

**Errors**

| status | code | when |
|---|---|---|
| 401 | UNAUTHENTICATED | see [error catalogue](../errors.md) |
| 403 | FORBIDDEN | see [error catalogue](../errors.md) |
| 404 | TENANT_NOT_FOUND | see [error catalogue](../errors.md) |

---

### GET /api/v1/staff/notifications/unread-count

Read the unread notification badge count.

| Property | Value |
|---|---|
| Auth | Admin or Manager or Waiter or Kitchen |
| Success status | 200 |
| Rate limit | default |

**Success response**

    {"success":true,"data":{}}

**Errors**

| status | code | when |
|---|---|---|
| 401 | UNAUTHENTICATED | see [error catalogue](../errors.md) |
| 403 | FORBIDDEN | see [error catalogue](../errors.md) |
| 404 | TENANT_NOT_FOUND | see [error catalogue](../errors.md) |

---

### POST /api/v1/staff/orders/[orderId]/delivery/assign

Assign a courier to a delivery order.

| Property | Value |
|---|---|
| Auth | Admin or Manager or Waiter |
| Success status | 200 |
| Rate limit | default |

**Path parameters**

| field | type | required | constraints |
|---|---|---|---|
| orderId | string | yes | min 1, max 64 |

**Request body** (application/json)

| field | type | required | constraints |
|---|---|---|---|
| assigneeName | string | yes | min 1, max 100 |

**Example request**

    {"assigneeName":"Rafiq"}

**Success response**

    {"success":true,"data":{}}

**Errors**

| status | code | when |
|---|---|---|
| 401 | UNAUTHENTICATED | see [error catalogue](../errors.md) |
| 403 | FORBIDDEN | see [error catalogue](../errors.md) |
| 403 | SUBSCRIPTION_INACTIVE | see [error catalogue](../errors.md) |
| 404 | TENANT_NOT_FOUND | see [error catalogue](../errors.md) |
| 400 | VALIDATION_ERROR | see [error catalogue](../errors.md) |
| 404 | NOT_FOUND | see [error catalogue](../errors.md) |
| 409 | STATE_CONFLICT | see [error catalogue](../errors.md) |

---

### POST /api/v1/staff/orders/[orderId]/delivery/delivered

Mark an out-for-delivery order delivered and complete it.

| Property | Value |
|---|---|
| Auth | Admin or Manager or Waiter |
| Success status | 200 |
| Rate limit | default |

**Path parameters**

| field | type | required | constraints |
|---|---|---|---|
| orderId | string | yes | min 1, max 64 |

**Success response**

    {"success":true,"data":{}}

**Errors**

| status | code | when |
|---|---|---|
| 401 | UNAUTHENTICATED | see [error catalogue](../errors.md) |
| 403 | FORBIDDEN | see [error catalogue](../errors.md) |
| 403 | SUBSCRIPTION_INACTIVE | see [error catalogue](../errors.md) |
| 404 | TENANT_NOT_FOUND | see [error catalogue](../errors.md) |
| 404 | NOT_FOUND | see [error catalogue](../errors.md) |
| 409 | STATE_CONFLICT | see [error catalogue](../errors.md) |

---

### POST /api/v1/staff/orders/[orderId]/delivery/out-for-delivery

Mark a ready, assigned delivery order as out for delivery.

| Property | Value |
|---|---|
| Auth | Admin or Manager or Waiter |
| Success status | 200 |
| Rate limit | default |

**Path parameters**

| field | type | required | constraints |
|---|---|---|---|
| orderId | string | yes | min 1, max 64 |

**Success response**

    {"success":true,"data":{}}

**Errors**

| status | code | when |
|---|---|---|
| 401 | UNAUTHENTICATED | see [error catalogue](../errors.md) |
| 403 | FORBIDDEN | see [error catalogue](../errors.md) |
| 403 | SUBSCRIPTION_INACTIVE | see [error catalogue](../errors.md) |
| 404 | TENANT_NOT_FOUND | see [error catalogue](../errors.md) |
| 404 | NOT_FOUND | see [error catalogue](../errors.md) |
| 409 | STATE_CONFLICT | see [error catalogue](../errors.md) |

---

### GET /api/v1/staff/shifts

Read the signed-in staff member's own shifts.

| Property | Value |
|---|---|
| Auth | Admin or Manager or Waiter or Kitchen |
| Success status | 200 |
| Rate limit | default |

**Query parameters**

| field | type | required | constraints |
|---|---|---|---|
| from | string | no | min 1 |
| to | string | no | min 1 |

**Success response**

    {"success":true,"data":{}}

**Errors**

| status | code | when |
|---|---|---|
| 401 | UNAUTHENTICATED | see [error catalogue](../errors.md) |
| 403 | FORBIDDEN | see [error catalogue](../errors.md) |
| 404 | TENANT_NOT_FOUND | see [error catalogue](../errors.md) |
| 400 | VALIDATION_ERROR | see [error catalogue](../errors.md) |
