# Storefront API

Generated from route contracts. Do not edit by hand - run `pnpm docs:api`.

All responses use the envelope documented in [README.md](README.md).

### GET /api/v1/storefront/branch

Read the branch profile (contact, hours, links) with its live open/closed status.

| Property | Value |
|---|---|
| Auth | Guest (tenant host, no session) |
| Success status | 200 |
| Rate limit | default |

**Success response**

    {"success":true,"data":{"id":"br_01HX","name":"Acme Bistro - Main","description":"Seasonal neighbourhood bistro.","address":"12 Main Street, Springfield","phone":"+15550100","email":"hello@acme.test","logoUrl":null,"bannerUrl":null,"timezone":"America/Los_Angeles","currency":"USD","openingHours":{"mon":{"open":"09:00","close":"22:00"}},"socialLinks":{"instagram":"https://instagram.com/acme"},"acceptingOrders":true,"deliveryEnabled":true,"deliveryFeeMinor":300,"deliveryFreeAboveMinor":3000,"deliveryMinOrderMinor":1000,"deliveryEtaMinutes":30,"status":{"isOpen":true,"status":"open","reason":"accepting_orders","nextOpenAt":null,"today":{"open":"09:00","close":"22:00"}}}}

**Errors**

| status | code | when |
|---|---|---|
| 404 | TENANT_NOT_FOUND | see [error catalogue](../errors.md) |

---

### GET /api/v1/storefront/loyalty

Read loyalty stamps, progress and available rewards.

| Property | Value |
|---|---|
| Auth | Guest (tenant host, no session) |
| Success status | 200 |
| Rate limit | default |

**Query parameters**

| field | type | required | constraints |
|---|---|---|---|
| visitorId | string | yes |  |

**Success response**

    {"success":true,"data":{"visitorId":"6f9b2c1e-6f6a-4f2e-9c1a-3a8c5d7e9b10","known":true,"stamps":4,"target":5,"rewardsAvailable":0,"canRedeem":false,"rewardPercent":10,"lifetimeEarned":4}}

**Errors**

| status | code | when |
|---|---|---|
| 404 | TENANT_NOT_FOUND | see [error catalogue](../errors.md) |
| 400 | VALIDATION_ERROR | see [error catalogue](../errors.md) |

---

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

### GET /api/v1/storefront/orders

Read the visitor's order history with reorder data (no contact details).

| Property | Value |
|---|---|
| Auth | Guest (tenant host, no session) |
| Success status | 200 |
| Rate limit | default |

**Query parameters**

| field | type | required | constraints |
|---|---|---|---|
| visitorId | string | yes |  |
| limit | integer | no | min 1, max 50 |
| cursor | string | no | min 1 |

**Success response**

    {"success":true,"data":{"items":[{"reference":"ORD-4F2A9C","status":"completed","paymentStatus":"paid","channel":"dine_in","placedAt":"2026-01-01T00:00:00.000Z","totalMinor":2165,"discountMinor":0,"currency":"USD","itemCount":2,"items":[{"menuItemId":"mi_01HX","name":"Ribeye","quantity":2,"lineTotalMinor":2165,"currentPriceMinor":1000,"available":true}]}],"nextCursor":null,"totalOrders":1}}

**Errors**

| status | code | when |
|---|---|---|
| 404 | TENANT_NOT_FOUND | see [error catalogue](../errors.md) |
| 400 | VALIDATION_ERROR | see [error catalogue](../errors.md) |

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
| channel | enum(dine_in, takeaway, delivery) | no |  |
| tableId | string | no | min 1, max 64 |
| qrToken | string | no | min 1, max 2048 |
| offerCode | string | no | min 1, max 24 |
| visitorId | string | no |  |
| redeemLoyalty | boolean | no |  |
| items | array<object> | yes | min items 1, max items 100 |
| guestName | string | no | max 100 |
| guestPhone | string | no | max 30 |
| guestEmail | string | no | max 254 |
| note | string | no | max 500 |
| deliveryAddress | object | no |  |
| deliveryInstructions | string | no | max 500 |

**Example request**

    {"channel":"dine_in","tableId":"tbl_01HX","qrToken":"base64url(payload).base64url(hmac)","items":[{"menuItemId":"mi_01HX","quantity":2}],"guestName":"A Guest","guestPhone":"+8801700000000"}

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

### POST /api/v1/storefront/orders/[reference]/payments/online

Start (or reuse) an online checkout for the order's outstanding balance.

| Property | Value |
|---|---|
| Auth | Guest (tenant host, no session) |
| Success status | 201 |
| Rate limit | 20 per 60000 ms |

**Headers**

| header | requirement |
|---|---|
| x-order-token | required; the token returned at order creation |

**Path parameters**

| field | type | required | constraints |
|---|---|---|---|
| reference | string | yes | min 1, max 40 |

**Example request**

    {"name":"A Guest","email":"guest@example.com"}

**Success response**

    {"success":true,"data":{"attemptId":"pat_01HX","provider":"paddle","checkoutUrl":"https://pay.paddle.io/...","status":"pending","amountMinor":2165,"currency":"USD","paidAt":null}}

**Errors**

| status | code | when |
|---|---|---|
| 404 | TENANT_NOT_FOUND | see [error catalogue](../errors.md) |
| 404 | NOT_FOUND | see [error catalogue](../errors.md) |
| 400 | VALIDATION_ERROR | see [error catalogue](../errors.md) |
| 409 | STATE_CONFLICT | see [error catalogue](../errors.md) |
| 422 | PAYMENT_PROVIDER_UNAVAILABLE | see [error catalogue](../errors.md) |

---

### GET /api/v1/storefront/orders/[reference]/payments/online/[attemptId]

Read an online payment attempt; UddoktaPay attempts are verified server-side.

| Property | Value |
|---|---|
| Auth | Guest (tenant host, no session) |
| Success status | 200 |
| Rate limit | default |

**Headers**

| header | requirement |
|---|---|
| x-order-token | required; the token returned at order creation |

**Path parameters**

| field | type | required | constraints |
|---|---|---|---|
| reference | string | yes | min 1, max 40 |
| attemptId | string | yes | min 1, max 64 |

**Success response**

    {"success":true,"data":{"attemptId":"pat_01HX","provider":"uddoktapay","checkoutUrl":"https://pay.example.com/...","status":"pending","amountMinor":10000,"currency":"BDT","paidAt":null}}

**Errors**

| status | code | when |
|---|---|---|
| 404 | TENANT_NOT_FOUND | see [error catalogue](../errors.md) |
| 404 | NOT_FOUND | see [error catalogue](../errors.md) |

---

### POST /api/v1/storefront/orders/[reference]/review

Leave one review for a completed guest order.

| Property | Value |
|---|---|
| Auth | Guest (tenant host, no session) |
| Success status | 201 |
| Rate limit | 10 per 60000 ms |

**Headers**

| header | requirement |
|---|---|
| x-order-token | optional; required unless the visitorId matches the order |

**Path parameters**

| field | type | required | constraints |
|---|---|---|---|
| reference | string | yes | min 1, max 40 |

**Request body** (application/json)

| field | type | required | constraints |
|---|---|---|---|
| rating | integer | yes | min 1, max 5 |
| text | string | no | max 2000 |
| visitorId | string | no |  |

**Example request**

    {"rating":5,"text":"Great food and quick service."}

**Success response**

    {"success":true,"data":{"id":"rev_01HX","rating":5,"text":"Great food and quick service.","status":"visible","createdAt":"2026-01-01T00:00:00.000Z"}}

**Errors**

| status | code | when |
|---|---|---|
| 404 | TENANT_NOT_FOUND | see [error catalogue](../errors.md) |
| 400 | VALIDATION_ERROR | see [error catalogue](../errors.md) |
| 404 | NOT_FOUND | see [error catalogue](../errors.md) |
| 409 | STATE_CONFLICT | see [error catalogue](../errors.md) |
| 429 | RATE_LIMITED | see [error catalogue](../errors.md) |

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

### GET /api/v1/storefront/payment-options

Read whether online payment is available for the storefront branch currency.

| Property | Value |
|---|---|
| Auth | Guest (tenant host, no session) |
| Success status | 200 |
| Rate limit | default |

**Success response**

    {"success":true,"data":{"onlineEnabled":true,"provider":"paddle","currency":"USD"}}

**Errors**

| status | code | when |
|---|---|---|
| 404 | TENANT_NOT_FOUND | see [error catalogue](../errors.md) |
| 409 | STATE_CONFLICT | see [error catalogue](../errors.md) |

---

### GET /api/v1/storefront/profile

Read the non-sensitive guest profile summary (recognition + loyalty only).

| Property | Value |
|---|---|
| Auth | Guest (tenant host, no session) |
| Success status | 200 |
| Rate limit | default |

**Headers**

| header | requirement |
|---|---|
| x-order-token | optional; a tracking token from a past order marks the caller verified but never unlocks contact details or order history |

**Query parameters**

| field | type | required | constraints |
|---|---|---|---|
| visitorId | string | yes |  |

**Success response**

    {"success":true,"data":{"visitorId":"6f9b2c1e-6f6a-4f2e-9c1a-3a8c5d7e9b10","known":true,"displayName":"A Guest","visitCount":2,"loyalty":{"visits":2,"target":5,"remaining":3},"verified":false}}

**Errors**

| status | code | when |
|---|---|---|
| 404 | TENANT_NOT_FOUND | see [error catalogue](../errors.md) |
| 400 | VALIDATION_ERROR | see [error catalogue](../errors.md) |

---

### POST /api/v1/storefront/profile

Attach optional contact details to the customer linked to a visitorId; returns only the non-sensitive summary.

| Property | Value |
|---|---|
| Auth | Guest (tenant host, no session) |
| Success status | 200 |
| Rate limit | 10 per 60000 ms |

**Request body** (application/json)

| field | type | required | constraints |
|---|---|---|---|
| visitorId | string | yes |  |
| name | string | no | max 100 |
| phone | string | no | max 30 |
| email | string | no | max 254 |

**Example request**

    {"visitorId":"6f9b2c1e-6f6a-4f2e-9c1a-3a8c5d7e9b10","name":"A Guest","phone":"+8801700000000","email":"guest@example.com"}

**Success response**

    {"success":true,"data":{"visitorId":"6f9b2c1e-6f6a-4f2e-9c1a-3a8c5d7e9b10","known":true,"displayName":"A Guest","visitCount":0,"loyalty":{"visits":0,"target":5,"remaining":5},"verified":false}}

**Errors**

| status | code | when |
|---|---|---|
| 404 | TENANT_NOT_FOUND | see [error catalogue](../errors.md) |
| 400 | VALIDATION_ERROR | see [error catalogue](../errors.md) |
| 429 | RATE_LIMITED | see [error catalogue](../errors.md) |

---

### GET /api/v1/storefront/profile/contact

Read the guest's attached contact details; requires a tracking token from one of their orders.

| Property | Value |
|---|---|
| Auth | Guest (tenant host, no session) |
| Success status | 200 |
| Rate limit | default |

**Headers**

| header | requirement |
|---|---|
| x-order-token | required; a tracking token for an order linked to this visitor unlocks the contact fields |

**Query parameters**

| field | type | required | constraints |
|---|---|---|---|
| visitorId | string | yes |  |

**Success response**

    {"success":true,"data":{"visitorId":"6f9b2c1e-6f6a-4f2e-9c1a-3a8c5d7e9b10","unlocked":true,"name":"A Guest","phone":"+8801700000000","email":"guest@example.com"}}

**Errors**

| status | code | when |
|---|---|---|
| 404 | TENANT_NOT_FOUND | see [error catalogue](../errors.md) |
| 400 | VALIDATION_ERROR | see [error catalogue](../errors.md) |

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
| channel | enum(dine_in, takeaway, delivery) | no |  |
| offerCode | string | no | min 1, max 24 |
| visitorId | string | no |  |
| redeemLoyalty | boolean | no |  |
| items | array<object> | yes | min items 1, max items 100 |

**Example request**

    {"channel":"delivery","items":[{"menuItemId":"mi_01HX","quantity":2}]}

**Success response**

    {"success":true,"data":{"branchId":"br_01HX","currency":"USD","subtotalMinor":2000,"taxMinor":165,"serviceChargeMinor":0,"deliveryFeeMinor":300,"totalMinor":2465,"deliveryEnabled":true,"deliveryMinOrderMinor":1000,"deliveryFreeAboveMinor":3000,"deliveryEtaMinutes":30,"meetsDeliveryMinimum":true,"lines":[{"menuItemId":"mi_01HX","name":"Ribeye","quantity":2,"unitPriceMinor":1000,"lineTotalMinor":2165}]}}

**Errors**

| status | code | when |
|---|---|---|
| 404 | TENANT_NOT_FOUND | see [error catalogue](../errors.md) |
| 400 | VALIDATION_ERROR | see [error catalogue](../errors.md) |
| 404 | NOT_FOUND | see [error catalogue](../errors.md) |
| 409 | STATE_CONFLICT | see [error catalogue](../errors.md) |

---

### GET /api/v1/storefront/reservations

List the visitor's own reservations.

| Property | Value |
|---|---|
| Auth | Guest (tenant host, no session) |
| Success status | 200 |
| Rate limit | default |

**Query parameters**

| field | type | required | constraints |
|---|---|---|---|
| visitorId | string | yes |  |
| limit | integer | no | min 1, max 100 |

**Success response**

    {"success":true,"data":{}}

**Errors**

| status | code | when |
|---|---|---|
| 404 | TENANT_NOT_FOUND | see [error catalogue](../errors.md) |
| 400 | VALIDATION_ERROR | see [error catalogue](../errors.md) |

---

### POST /api/v1/storefront/reservations

Request a table reservation; the server assigns a fitting table or rejects the slot.

| Property | Value |
|---|---|
| Auth | Guest (tenant host, no session) |
| Success status | 201 |
| Rate limit | 10 per 60000 ms |

**Request body** (application/json)

| field | type | required | constraints |
|---|---|---|---|
| visitorId | string | yes |  |
| guestName | string | yes | min 1, max 100 |
| guestPhone | string | yes | min 5, max 30 |
| guestEmail | string | no | max 254 |
| partySize | integer | yes | min 1, max 20 |
| reservationAt | string | yes | min 1, max 64 |
| note | string | no | max 500 |

**Example request**

    {"visitorId":"6f9b2c1e-6f6a-4f2e-9c1a-3a8c5d7e9b10","guestName":"Ayesha Rahman","guestPhone":"+8801700000001","partySize":2,"reservationAt":"2026-12-20T19:30:00.000Z","note":"Window seat if possible"}

**Success response**

    {"success":true,"data":{"id":"res_01HX","tableId":"tbl_01HX","tableLabel":"T4","partySize":2,"reservationAt":"2026-12-20T19:30:00.000Z","durationMinutes":90,"status":"pending"}}

**Errors**

| status | code | when |
|---|---|---|
| 404 | TENANT_NOT_FOUND | see [error catalogue](../errors.md) |
| 400 | VALIDATION_ERROR | see [error catalogue](../errors.md) |
| 404 | NOT_FOUND | see [error catalogue](../errors.md) |
| 409 | STATE_CONFLICT | see [error catalogue](../errors.md) |
| 429 | RATE_LIMITED | see [error catalogue](../errors.md) |

---

### POST /api/v1/storefront/reservations/[reservationId]/cancel

Cancel the visitor's own reservation.

| Property | Value |
|---|---|
| Auth | Guest (tenant host, no session) |
| Success status | 200 |
| Rate limit | default |

**Path parameters**

| field | type | required | constraints |
|---|---|---|---|
| reservationId | string | yes | min 1, max 64 |

**Request body** (application/json)

| field | type | required | constraints |
|---|---|---|---|
| visitorId | string | yes |  |

**Success response**

    {"success":true,"data":{}}

**Errors**

| status | code | when |
|---|---|---|
| 404 | TENANT_NOT_FOUND | see [error catalogue](../errors.md) |
| 400 | VALIDATION_ERROR | see [error catalogue](../errors.md) |
| 404 | NOT_FOUND | see [error catalogue](../errors.md) |
| 409 | STATE_CONFLICT | see [error catalogue](../errors.md) |

---

### GET /api/v1/storefront/reviews

Read visible guest reviews and the average rating.

| Property | Value |
|---|---|
| Auth | Guest (tenant host, no session) |
| Success status | 200 |
| Rate limit | default |

**Query parameters**

| field | type | required | constraints |
|---|---|---|---|
| limit | integer | no | min 1, max 50 |

**Success response**

    {"success":true,"data":{"average":4.67,"count":3,"items":[{"id":"rev_01HX","rating":5,"text":"Great food and quick service.","createdAt":"2026-01-01T00:00:00.000Z"}]}}

**Errors**

| status | code | when |
|---|---|---|
| 404 | TENANT_NOT_FOUND | see [error catalogue](../errors.md) |
| 400 | VALIDATION_ERROR | see [error catalogue](../errors.md) |
