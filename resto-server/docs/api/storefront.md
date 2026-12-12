# Storefront API

Generated from route contracts. Do not edit by hand - run `pnpm docs:api`.

All responses use the envelope documented in [README.md](README.md).

### GET /api/v1/storefront/menu

Read the guest menu (active categories, available items).

| Property | Value |
|---|---|
| Auth | Guest (tenant host, no session) |
| Success status | 200 |
| Rate limit | default |

**Success response**

    {"success":true,"data":{}}

**Errors**

| status | code | when |
|---|---|---|
| 404 | TENANT_NOT_FOUND | see [error catalogue](../errors.md) |

---

### GET /api/v1/storefront/offers

Public list of currently available offers.

| Property | Value |
|---|---|
| Auth | Guest (tenant host, no session) |
| Success status | 200 |
| Rate limit | default |

**Success response**

    {"success":true,"data":{}}

**Errors**

| status | code | when |
|---|---|---|
| 404 | TENANT_NOT_FOUND | see [error catalogue](../errors.md) |

---

### POST /api/v1/storefront/orders

Place a guest order; returns a one-time tracking token.

| Property | Value |
|---|---|
| Auth | Guest (tenant host, no session) |
| Success status | 201 |
| Rate limit | 10 per 60000 ms |

**Headers**

| header | requirement |
|---|---|
| Idempotency-Key | required; replay returns the original order and token |

**Request body** (application/json)

| field | type | required | constraints |
|---|---|---|---|
| tableId | string | no | min 1, max 64 |
| offerCode | string | no | min 1, max 24 |
| items | array<object> | yes | min items 1, max items 100 |
| guestName | string | no | max 100 |
| guestPhone | string | no | max 30 |
| note | string | no | max 500 |

**Example request**

    {"tableId":"tbl_01HX","items":[{"menuItemId":"mi_01HX","quantity":2}],"guestName":"A Guest","guestPhone":"+8801700000000"}

**Success response**

    {"success":true,"data":{"order":{"id":"ord_01HX","publicReference":"ORD-4F2A9C","status":"submitted","channel":"dine_in","totalMinor":2165,"currency":"USD"},"trackingToken":"24-byte hex token, shown once"}}

**Errors**

| status | code | when |
|---|---|---|
| 404 | TENANT_NOT_FOUND | see [error catalogue](../errors.md) |
| 400 | VALIDATION_ERROR | see [error catalogue](../errors.md) |
| 404 | NOT_FOUND | see [error catalogue](../errors.md) |
| 409 | STATE_CONFLICT | see [error catalogue](../errors.md) |
| 429 | RATE_LIMITED | see [error catalogue](../errors.md) |

---

### GET /api/v1/storefront/orders/[reference]

Track a guest order with its tracking token.

| Property | Value |
|---|---|
| Auth | Guest (tenant host, no session) |
| Success status | 200 |
| Rate limit | default |

**Headers**

| header | requirement |
|---|---|
| x-order-token | required; the token returned at creation |

**Path parameters**

| field | type | required | constraints |
|---|---|---|---|
| reference | string | yes | min 1, max 40 |

**Success response**

    {"success":true,"data":{}}

**Errors**

| status | code | when |
|---|---|---|
| 404 | TENANT_NOT_FOUND | see [error catalogue](../errors.md) |
| 404 | NOT_FOUND | see [error catalogue](../errors.md) |

---

### POST /api/v1/storefront/orders/[reference]/service-requests

Call the waiter for water, the bill, assistance or cutlery.

| Property | Value |
|---|---|
| Auth | Guest (tenant host, no session) |
| Success status | 201 |
| Rate limit | 10 per 60000 ms |

**Headers**

| header | requirement |
|---|---|
| x-order-token | required; the token returned at creation |

**Path parameters**

| field | type | required | constraints |
|---|---|---|---|
| reference | string | yes | min 1, max 40 |

**Request body** (application/json)

| field | type | required | constraints |
|---|---|---|---|
| type | enum(water, bill, assistance, cutlery) | yes |  |
| note | string | no | max 200 |

**Example request**

    {"type":"water","note":"Two glasses, please"}

**Success response**

    {"success":true,"data":{}}

**Errors**

| status | code | when |
|---|---|---|
| 404 | TENANT_NOT_FOUND | see [error catalogue](../errors.md) |
| 400 | VALIDATION_ERROR | see [error catalogue](../errors.md) |
| 404 | NOT_FOUND | see [error catalogue](../errors.md) |
| 429 | RATE_LIMITED | see [error catalogue](../errors.md) |

---

### POST /api/v1/storefront/quote

Price a cart without creating an order.

| Property | Value |
|---|---|
| Auth | Guest (tenant host, no session) |
| Success status | 200 |
| Rate limit | 30 per 60000 ms |

**Request body** (application/json)

| field | type | required | constraints |
|---|---|---|---|
| tableId | string | no | min 1, max 64 |
| offerCode | string | no | min 1, max 24 |
| items | array<object> | yes | min items 1, max items 100 |

**Example request**

    {"tableId":"tbl_01HX","items":[{"menuItemId":"mi_01HX","quantity":2}]}

**Success response**

    {"success":true,"data":{"branchId":"br_01HX","currency":"USD","subtotalMinor":2000,"taxMinor":165,"serviceChargeMinor":0,"totalMinor":2165,"lines":[{"menuItemId":"mi_01HX","name":"Ribeye","quantity":2,"unitPriceMinor":1000,"lineTotalMinor":2165}]}}

**Errors**

| status | code | when |
|---|---|---|
| 404 | TENANT_NOT_FOUND | see [error catalogue](../errors.md) |
| 400 | VALIDATION_ERROR | see [error catalogue](../errors.md) |
| 404 | NOT_FOUND | see [error catalogue](../errors.md) |
| 409 | STATE_CONFLICT | see [error catalogue](../errors.md) |
