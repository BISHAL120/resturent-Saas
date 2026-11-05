# Waiter API

Generated from route contracts. Do not edit by hand - run pnpm docs:api.

All responses use the envelope documented in [README.md](README.md).

### GET /api/v1/waiter/floor

Read the floor for table service.

| Property | Value |
|---|---|
| Auth | Waiter |
| Success status | 200 |
| Rate limit | default |

**Success response**

    {"success":true,"data":{}}

**Errors**

| status | code | when |
|---|---|---|
| 401 | UNAUTHENTICATED | see [error catalogue](../errors.md) |
| 403 | FORBIDDEN | see [error catalogue](../errors.md) |
| 403 | SUBSCRIPTION_INACTIVE | see [error catalogue](../errors.md) |
| 404 | TENANT_NOT_FOUND | see [error catalogue](../errors.md) |
| 403 | TENANT_MISMATCH | see [error catalogue](../errors.md) |

---

### GET /api/v1/waiter/menu

Read the menu available to staff for taking orders.

| Property | Value |
|---|---|
| Auth | Waiter |
| Success status | 200 |
| Rate limit | default |

**Success response**

    {"success":true,"data":{}}

**Errors**

| status | code | when |
|---|---|---|
| 401 | UNAUTHENTICATED | see [error catalogue](../errors.md) |
| 403 | FORBIDDEN | see [error catalogue](../errors.md) |
| 403 | SUBSCRIPTION_INACTIVE | see [error catalogue](../errors.md) |
| 404 | TENANT_NOT_FOUND | see [error catalogue](../errors.md) |
| 403 | TENANT_MISMATCH | see [error catalogue](../errors.md) |

---

### GET /api/v1/waiter/orders

List orders, optionally for one table session.

| Property | Value |
|---|---|
| Auth | Waiter |
| Success status | 200 |
| Rate limit | default |

**Query parameters**

| field | type | required | constraints |
|---|---|---|---|
| status | enum(draft, submitted, accepted, preparing, ready, served, completed, cancelled) | no |  |
| tableSessionId | string | no | min 1, max 64 |
| limit | integer | no | min 1, max 100 |
| cursor | string | no | min 1 |

**Success response**

    {"success":true,"data":{}}

**Errors**

| status | code | when |
|---|---|---|
| 401 | UNAUTHENTICATED | see [error catalogue](../errors.md) |
| 403 | FORBIDDEN | see [error catalogue](../errors.md) |
| 403 | SUBSCRIPTION_INACTIVE | see [error catalogue](../errors.md) |
| 404 | TENANT_NOT_FOUND | see [error catalogue](../errors.md) |
| 403 | TENANT_MISMATCH | see [error catalogue](../errors.md) |

---

### POST /api/v1/waiter/orders

Submit a dine-in order for an open table session.

| Property | Value |
|---|---|
| Auth | Waiter |
| Success status | 201 |
| Rate limit | default |

**Headers**

| header | requirement |
|---|---|
| Idempotency-Key | required; reuse to replay the same submission |

**Request body** (application/json)

| field | type | required | constraints |
|---|---|---|---|
| tableSessionId | string | yes | min 1 |
| items | array<object> | yes | min items 1, max items 100 |
| note | string | no | max 500 |

**Example request**

    {"tableSessionId":"ts_01HX","items":[{"menuItemId":"mi_01HX","quantity":2,"notes":"no onion"},{"menuItemId":"mi_02HX","quantity":1}],"note":"Birthday table"}

**Success response**

    {"success":true,"data":{"id":"ord_01HX","publicReference":"ORD-4F2A9C","status":"submitted","channel":"dine_in","tableSessionId":"ts_01HX","subtotalMinor":2400,"taxMinor":198,"serviceChargeMinor":0,"discountMinor":0,"tipMinor":0,"totalMinor":2598,"currency":"USD","items":[{"id":"oi_01HX","nameSnapshot":"Truffle Fries","quantity":2,"status":"pending","station":"Fryer"}]}}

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
| 403 | TENANT_MISMATCH | see [error catalogue](../errors.md) |

---

### GET /api/v1/waiter/orders/[orderId]

Read one order with its items and totals.

| Property | Value |
|---|---|
| Auth | Waiter |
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
| 403 | TENANT_MISMATCH | see [error catalogue](../errors.md) |

---

### POST /api/v1/waiter/orders/[orderId]/items

Add items to an order that is still in service.

| Property | Value |
|---|---|
| Auth | Waiter |
| Success status | 200 |
| Rate limit | default |

**Path parameters**

| field | type | required | constraints |
|---|---|---|---|
| orderId | string | yes | min 1, max 64 |

**Request body** (application/json)

| field | type | required | constraints |
|---|---|---|---|
| items | array<object> | yes | min items 1, max items 100 |
| note | string | no | max 500 |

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
| 403 | TENANT_MISMATCH | see [error catalogue](../errors.md) |

---

### POST /api/v1/waiter/orders/[orderId]/items/[itemId]/serve

Mark a ready item as served to the table.

| Property | Value |
|---|---|
| Auth | Waiter |
| Success status | 200 |
| Rate limit | default |

**Path parameters**

| field | type | required | constraints |
|---|---|---|---|
| orderId | string | yes | min 1, max 64 |
| itemId | string | yes | min 1, max 64 |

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
| 403 | TENANT_MISMATCH | see [error catalogue](../errors.md) |

---

### GET /api/v1/waiter/orders/[orderId]/payments

Read an order's payments and remaining balance.

| Property | Value |
|---|---|
| Auth | Waiter |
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
| 403 | TENANT_MISMATCH | see [error catalogue](../errors.md) |

---

### POST /api/v1/waiter/orders/[orderId]/payments

Capture a cash, card or wallet payment against an order balance.

| Property | Value |
|---|---|
| Auth | Waiter |
| Success status | 201 |
| Rate limit | default |

**Headers**

| header | requirement |
|---|---|
| Idempotency-Key | required; replay returns the original payment |

**Path parameters**

| field | type | required | constraints |
|---|---|---|---|
| orderId | string | yes | min 1, max 64 |

**Request body** (application/json)

| field | type | required | constraints |
|---|---|---|---|
| method | enum(cash, card, wallet) | yes |  |
| amountMinor | integer | yes | min 1, max 10000000 |
| tipMinor | integer | no | min 0, max 1000000 |

**Example request**

    {"method":"card","amountMinor":1200,"tipMinor":200}

**Success response**

    {"success":true,"data":{"payment":{"id":"pay_01HX","orderId":"ord_01HX","type":"payment","method":"card","amountMinor":1200,"tipMinor":200,"status":"captured","reference":"PAY-4F2A9C"},"balance":{"totalMinor":2598,"paidMinor":1200,"refundedMinor":0,"balanceMinor":1398}}}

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
| 403 | TENANT_MISMATCH | see [error catalogue](../errors.md) |

---

### GET /api/v1/waiter/service-requests

List guest calls, oldest first, optionally filtered by status.

| Property | Value |
|---|---|
| Auth | Waiter |
| Success status | 200 |
| Rate limit | default |

**Query parameters**

| field | type | required | constraints |
|---|---|---|---|
| status | enum(open, acknowledged, resolved) | no |  |
| limit | integer | no | min 1, max 100 |
| cursor | string | no | min 1 |

**Success response**

    {"success":true,"data":{}}

**Errors**

| status | code | when |
|---|---|---|
| 401 | UNAUTHENTICATED | see [error catalogue](../errors.md) |
| 403 | FORBIDDEN | see [error catalogue](../errors.md) |
| 403 | SUBSCRIPTION_INACTIVE | see [error catalogue](../errors.md) |
| 404 | TENANT_NOT_FOUND | see [error catalogue](../errors.md) |
| 403 | TENANT_MISMATCH | see [error catalogue](../errors.md) |

---

### POST /api/v1/waiter/service-requests/[requestId]/acknowledge

Claim a guest call so the floor knows it is handled.

| Property | Value |
|---|---|
| Auth | Waiter |
| Success status | 200 |
| Rate limit | default |

**Path parameters**

| field | type | required | constraints |
|---|---|---|---|
| requestId | string | yes | min 1, max 64 |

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
| 403 | TENANT_MISMATCH | see [error catalogue](../errors.md) |

---

### POST /api/v1/waiter/service-requests/[requestId]/resolve

Mark a guest call resolved.

| Property | Value |
|---|---|
| Auth | Waiter |
| Success status | 200 |
| Rate limit | default |

**Path parameters**

| field | type | required | constraints |
|---|---|---|---|
| requestId | string | yes | min 1, max 64 |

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
| 403 | TENANT_MISMATCH | see [error catalogue](../errors.md) |

---

### GET /api/v1/waiter/tables/[tableId]

Read one table and its open session.

| Property | Value |
|---|---|
| Auth | Waiter |
| Success status | 200 |
| Rate limit | default |

**Path parameters**

| field | type | required | constraints |
|---|---|---|---|
| tableId | string | yes | min 1, max 64 |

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
| 403 | TENANT_MISMATCH | see [error catalogue](../errors.md) |

---

### POST /api/v1/waiter/tables/[tableId]/clear

Close the table session and mark the table free.

| Property | Value |
|---|---|
| Auth | Waiter |
| Success status | 200 |
| Rate limit | default |

**Path parameters**

| field | type | required | constraints |
|---|---|---|---|
| tableId | string | yes | min 1, max 64 |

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
| 403 | TENANT_MISMATCH | see [error catalogue](../errors.md) |

---

### POST /api/v1/waiter/tables/[tableId]/seat

Seat guests at a free table (one open session per table).

| Property | Value |
|---|---|
| Auth | Waiter |
| Success status | 201 |
| Rate limit | default |

**Path parameters**

| field | type | required | constraints |
|---|---|---|---|
| tableId | string | yes | min 1, max 64 |

**Request body** (application/json)

| field | type | required | constraints |
|---|---|---|---|
| guestCount | integer | yes | min 1, max 50 |

**Example request**

    {"guestCount":2}

**Success response**

    {"success":true,"data":{"id":"tbl_01HX","label":"Table 4","zone":"Main","seats":4,"status":"occupied","position":3,"session":{"id":"ts_01HX","guestCount":2,"openedAt":"2026-01-01T12:00:00.000Z","openedById":"usr_01HX"}}}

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
| 403 | TENANT_MISMATCH | see [error catalogue](../errors.md) |
