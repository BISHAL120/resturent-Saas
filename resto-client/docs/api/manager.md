# Manager API

Generated from route contracts. Do not edit by hand - run pnpm docs:api.

All responses use the envelope documented in [README.md](README.md).

### GET /api/v1/manager/activity

Read the workspace audit feed for service oversight.

| Property | Value |
|---|---|
| Auth | Manager |
| Success status | 200 |
| Rate limit | default |

**Query parameters**

| field | type | required | constraints |
|---|---|---|---|
| action | string | no | max 100 |
| entityType | string | no | max 60 |
| actorId | string | no | max 64 |
| from | string | no | min 1 |
| to | string | no | min 1 |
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

### GET /api/v1/manager/floor

Read the floor: tables, status and open sessions.

| Property | Value |
|---|---|
| Auth | Manager |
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

### POST /api/v1/manager/floor/tables/[tableId]/clear

Close a table session and free the table.

| Property | Value |
|---|---|
| Auth | Manager |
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

### POST /api/v1/manager/floor/tables/[tableId]/transfer

Move an open session to another free table.

| Property | Value |
|---|---|
| Auth | Manager |
| Success status | 200 |
| Rate limit | default |

**Path parameters**

| field | type | required | constraints |
|---|---|---|---|
| tableId | string | yes | min 1, max 64 |

**Request body** (application/json)

| field | type | required | constraints |
|---|---|---|---|
| toTableId | string | yes | min 1, max 64 |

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

### GET /api/v1/manager/menu/availability

List the menu with availability for floor/kitchen oversight.

| Property | Value |
|---|---|
| Auth | Manager |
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

### PATCH /api/v1/manager/menu/items/[itemId]/availability

Toggle an item's availability during service.

| Property | Value |
|---|---|
| Auth | Manager |
| Success status | 200 |
| Rate limit | default |

**Path parameters**

| field | type | required | constraints |
|---|---|---|---|
| itemId | string | yes | min 1, max 64 |

**Request body** (application/json)

| field | type | required | constraints |
|---|---|---|---|
| available | boolean | yes |  |
| soldOutUntil | string / null | no |  |

**Success response**

    {"success":true,"data":{}}

**Errors**

| status | code | when |
|---|---|---|
| 400 | VALIDATION_ERROR | see [error catalogue](../errors.md) |
| 401 | UNAUTHENTICATED | see [error catalogue](../errors.md) |
| 403 | FORBIDDEN | see [error catalogue](../errors.md) |
| 403 | SUBSCRIPTION_INACTIVE | see [error catalogue](../errors.md) |
| 404 | NOT_FOUND | see [error catalogue](../errors.md) |
| 404 | TENANT_NOT_FOUND | see [error catalogue](../errors.md) |
| 403 | TENANT_MISMATCH | see [error catalogue](../errors.md) |

---

### GET /api/v1/manager/operations

Read service controls: accepting orders, ETA override and notice.

| Property | Value |
|---|---|
| Auth | Manager |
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

### PATCH /api/v1/manager/operations

Update service controls during service.

| Property | Value |
|---|---|
| Auth | Manager |
| Success status | 200 |
| Rate limit | default |

**Request body** (application/json)

| field | type | required | constraints |
|---|---|---|---|
| acceptingOrders | boolean | no |  |
| etaOverrideMinutes | integer / null | no |  |
| notice | string / null | no |  |
| noticeUntil | string / null | no |  |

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
| 403 | TENANT_MISMATCH | see [error catalogue](../errors.md) |

---

### GET /api/v1/manager/orders

List orders with optional status/session filters.

| Property | Value |
|---|---|
| Auth | Manager |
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

### GET /api/v1/manager/orders/[orderId]

Read any order in the workspace.

| Property | Value |
|---|---|
| Auth | Manager |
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

### POST /api/v1/manager/orders/[orderId]/accept

Accept a submitted order so the kitchen can start it.

| Property | Value |
|---|---|
| Auth | Manager |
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
| 403 | TENANT_MISMATCH | see [error catalogue](../errors.md) |

---

### POST /api/v1/manager/orders/[orderId]/cancel

Cancel an order that is not yet served.

| Property | Value |
|---|---|
| Auth | Manager |
| Success status | 200 |
| Rate limit | default |

**Path parameters**

| field | type | required | constraints |
|---|---|---|---|
| orderId | string | yes | min 1, max 64 |

**Request body** (application/json)

| field | type | required | constraints |
|---|---|---|---|
| reason | string | yes | min 3, max 500 |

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

### GET /api/v1/manager/payments

List captured payments and refunds.

| Property | Value |
|---|---|
| Auth | Manager |
| Success status | 200 |
| Rate limit | default |

**Query parameters**

| field | type | required | constraints |
|---|---|---|---|
| orderId | string | no | min 1, max 64 |
| method | enum(cash, card, wallet) | no |  |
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

### GET /api/v1/manager/service-requests

Monitor guest calls across the floor.

| Property | Value |
|---|---|
| Auth | Manager |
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

### POST /api/v1/manager/service-requests/[requestId]/acknowledge

Acknowledge a guest call as the manager.

| Property | Value |
|---|---|
| Auth | Manager |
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

### POST /api/v1/manager/service-requests/[requestId]/resolve

Resolve a guest call as the manager.

| Property | Value |
|---|---|
| Auth | Manager |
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
