# Admin API

Generated from route contracts. Do not edit by hand - run `pnpm docs:api`.

All responses use the envelope documented in [README.md](README.md).

### GET /api/v1/admin/audit-logs

Read the workspace audit trail with filters.

| Property | Value |
|---|---|
| Auth | Admin |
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
| 404 | TENANT_NOT_FOUND | see [error catalogue](../errors.md) |
| 400 | VALIDATION_ERROR | see [error catalogue](../errors.md) |

---

### GET /api/v1/admin/billing

Read the workspace subscription plan, status and period.

| Property | Value |
|---|---|
| Auth | Admin |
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

### POST /api/v1/admin/billing/cancel

Cancel the subscription at the end of the current period.

| Property | Value |
|---|---|
| Auth | Admin |
| Success status | 200 |
| Rate limit | 10 per 60000 ms |

**Success response**

    {"success":true,"data":{"subscription":{"status":"cancelled"},"access":{"access":"full"}}}

**Errors**

| status | code | when |
|---|---|---|
| 401 | UNAUTHENTICATED | see [error catalogue](../errors.md) |
| 403 | FORBIDDEN | see [error catalogue](../errors.md) |
| 404 | TENANT_NOT_FOUND | see [error catalogue](../errors.md) |
| 404 | NOT_FOUND | see [error catalogue](../errors.md) |
| 503 | BILLING_PROVIDER_UNAVAILABLE | see [error catalogue](../errors.md) |

---

### POST /api/v1/admin/billing/checkout

Start a hosted subscription checkout (BDT → UddoktaPay, other → Paddle).

| Property | Value |
|---|---|
| Auth | Admin |
| Success status | 201 |
| Rate limit | 20 per 60000 ms |

**Request body** (application/json)

| field | type | required | constraints |
|---|---|---|---|
| planKey | string | yes | min 1, max 40 |
| interval | enum(monthly, yearly) | yes |  |
| region | enum(BD, GLOBAL) | no |  |
| currency | enum(BDT, USD) | no |  |

**Example request**

    {"planKey":"growth","interval":"monthly","region":"BD"}

**Success response**

    {"success":true,"data":{"invoiceId":"inv_01HX","planKey":"growth","interval":"monthly","provider":"uddoktapay","checkoutUrl":"https://pay.example.com/...","status":"pending","amountMinor":400000,"currency":"BDT"}}

**Errors**

| status | code | when |
|---|---|---|
| 401 | UNAUTHENTICATED | see [error catalogue](../errors.md) |
| 403 | FORBIDDEN | see [error catalogue](../errors.md) |
| 400 | VALIDATION_ERROR | see [error catalogue](../errors.md) |
| 404 | TENANT_NOT_FOUND | see [error catalogue](../errors.md) |
| 503 | BILLING_PROVIDER_UNAVAILABLE | see [error catalogue](../errors.md) |
| 500 | INTERNAL | see [error catalogue](../errors.md) |

---

### GET /api/v1/admin/billing/plans

List the subscription plans, prices, trial and grace days.

| Property | Value |
|---|---|
| Auth | Admin |
| Success status | 200 |
| Rate limit | default |

**Success response**

    {"success":true,"data":[{"key":"starter","name":"Starter","trialDays":14,"graceDays":7,"prices":{"monthly":{"BDT":{"amountMinor":200000},"USD":{"amountMinor":2900}},"yearly":{"BDT":{"amountMinor":2000000},"USD":{"amountMinor":29000}}}}]}

**Errors**

| status | code | when |
|---|---|---|
| 401 | UNAUTHENTICATED | see [error catalogue](../errors.md) |
| 403 | FORBIDDEN | see [error catalogue](../errors.md) |
| 404 | TENANT_NOT_FOUND | see [error catalogue](../errors.md) |

---

### GET /api/v1/admin/billing/subscription

Read the current subscription, access state and invoice (billing) history.

| Property | Value |
|---|---|
| Auth | Admin |
| Success status | 200 |
| Rate limit | default |

**Success response**

    {"success":true,"data":{"subscription":{"id":"sub_01HX","planKey":"growth","interval":"monthly","status":"active","provider":"paddle","currentPeriodEnd":"2026-02-01T00:00:00.000Z"},"access":{"status":"active","access":"full","warning":false,"periodEnd":"2026-02-01T00:00:00.000Z","graceEndsAt":null},"invoices":[]}}

**Errors**

| status | code | when |
|---|---|---|
| 401 | UNAUTHENTICATED | see [error catalogue](../errors.md) |
| 403 | FORBIDDEN | see [error catalogue](../errors.md) |
| 404 | TENANT_NOT_FOUND | see [error catalogue](../errors.md) |

---

### GET /api/v1/admin/branches

List the workspace's branches.

| Property | Value |
|---|---|
| Auth | Admin |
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

### PATCH /api/v1/admin/branches/[branchId]

Update a branch profile (contact, hours, links), tax/service rates and service notice.

| Property | Value |
|---|---|
| Auth | Admin or Manager |
| Success status | 200 |
| Rate limit | default |

**Path parameters**

| field | type | required | constraints |
|---|---|---|---|
| branchId | string | yes | min 1, max 64 |

**Request body** (application/json)

| field | type | required | constraints |
|---|---|---|---|
| name | string | no | min 1, max 100 |
| description | string / null | no |  |
| address | string / null | no |  |
| phone | string / null | no |  |
| email | string / null | no |  |
| logoUrl | string / null | no |  |
| bannerUrl | string / null | no |  |
| openingHours | object | no |  |
| socialLinks | object | no |  |
| timezone | string | no | min 1, max 100 |
| taxRateBps | integer | no | min 0, max 10000 |
| serviceChargeBps | integer | no | min 0, max 10000 |
| acceptingOrders | boolean | no |  |
| etaOverrideMinutes | integer / null | no |  |
| deliveryEnabled | boolean | no |  |
| deliveryFeeMinor | integer | no | min 0, max 100000 |
| deliveryFreeAboveMinor | integer / null | no |  |
| deliveryMinOrderMinor | integer | no | min 0, max 1000000 |
| deliveryEtaMinutes | integer / null | no |  |
| notice | string / null | no |  |
| noticeUntil | string / null | no |  |

**Example request**

    {"name":"Acme Bistro - Main","description":"Seasonal neighbourhood bistro.","address":"12 Main Street, Springfield","phone":"+15550100","email":"hello@acme.test","openingHours":{"mon":{"open":"09:00","close":"22:00"}},"socialLinks":{"instagram":"https://instagram.com/acme"},"taxRateBps":825,"serviceChargeBps":1000,"acceptingOrders":true,"notice":"Kitchen closes at 22:30"}

**Success response**

    {"success":true,"data":{"id":"br_01HX","name":"Acme Bistro - Main","description":"Seasonal neighbourhood bistro.","address":"12 Main Street, Springfield","phone":"+15550100","email":"hello@acme.test","logoUrl":null,"bannerUrl":null,"openingHours":{"mon":{"open":"09:00","close":"22:00"}},"socialLinks":{"instagram":"https://instagram.com/acme"},"timezone":"America/Los_Angeles","currency":"USD","taxRateBps":825,"serviceChargeBps":1000,"acceptingOrders":true,"etaOverrideMinutes":null,"notice":"Kitchen closes at 22:30","noticeUntil":null}}

**Errors**

| status | code | when |
|---|---|---|
| 400 | VALIDATION_ERROR | see [error catalogue](../errors.md) |
| 401 | UNAUTHENTICATED | see [error catalogue](../errors.md) |
| 403 | FORBIDDEN | see [error catalogue](../errors.md) |
| 404 | NOT_FOUND | see [error catalogue](../errors.md) |
| 404 | TENANT_NOT_FOUND | see [error catalogue](../errors.md) |

---

### GET /api/v1/admin/customers

List or search customers by name, phone or email.

| Property | Value |
|---|---|
| Auth | Admin |
| Success status | 200 |
| Rate limit | default |

**Query parameters**

| field | type | required | constraints |
|---|---|---|---|
| q | string | no | max 100 |
| limit | integer | no | min 1, max 100 |
| cursor | string | no | min 1 |

**Success response**

    {"success":true,"data":{}}

**Errors**

| status | code | when |
|---|---|---|
| 401 | UNAUTHENTICATED | see [error catalogue](../errors.md) |
| 403 | FORBIDDEN | see [error catalogue](../errors.md) |
| 404 | TENANT_NOT_FOUND | see [error catalogue](../errors.md) |

---

### GET /api/v1/admin/customers/[customerId]

Read one customer with history totals.

| Property | Value |
|---|---|
| Auth | Admin |
| Success status | 200 |
| Rate limit | default |

**Path parameters**

| field | type | required | constraints |
|---|---|---|---|
| customerId | string | yes | min 1, max 64 |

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

### PATCH /api/v1/admin/customers/[customerId]

Update customer contact details, notes or consent.

| Property | Value |
|---|---|
| Auth | Admin |
| Success status | 200 |
| Rate limit | default |

**Path parameters**

| field | type | required | constraints |
|---|---|---|---|
| customerId | string | yes | min 1, max 64 |

**Request body** (application/json)

| field | type | required | constraints |
|---|---|---|---|
| name | string | no | max 100 |
| phone | string | no | max 30 |
| email | string | no | max 200 |
| notes | string | no | max 2000 |
| marketingOptIn | boolean | no |  |

**Success response**

    {"success":true,"data":{}}

**Errors**

| status | code | when |
|---|---|---|
| 401 | UNAUTHENTICATED | see [error catalogue](../errors.md) |
| 403 | FORBIDDEN | see [error catalogue](../errors.md) |
| 404 | TENANT_NOT_FOUND | see [error catalogue](../errors.md) |
| 400 | VALIDATION_ERROR | see [error catalogue](../errors.md) |
| 404 | NOT_FOUND | see [error catalogue](../errors.md) |

---

### GET /api/v1/admin/employees

List employee records.

| Property | Value |
|---|---|
| Auth | Admin |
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

### POST /api/v1/admin/employees

Create an employee record (HR only; panel access is via members).

| Property | Value |
|---|---|
| Auth | Admin |
| Success status | 201 |
| Rate limit | default |

**Request body** (application/json)

| field | type | required | constraints |
|---|---|---|---|
| name | string | yes | min 1, max 100 |
| email | string | no | max 200 |
| phone | string | no | max 30 |
| roleTitle | string | yes | min 1, max 60 |
| employmentType | enum(full_time, part_time, contract) | no |  |
| hourlyRateMinor | integer / null | no |  |
| hiredAt | string | no | min 1 |

**Success response**

    {"success":true,"data":{}}

**Errors**

| status | code | when |
|---|---|---|
| 401 | UNAUTHENTICATED | see [error catalogue](../errors.md) |
| 403 | FORBIDDEN | see [error catalogue](../errors.md) |
| 404 | TENANT_NOT_FOUND | see [error catalogue](../errors.md) |
| 400 | VALIDATION_ERROR | see [error catalogue](../errors.md) |

---

### DELETE /api/v1/admin/employees/[employeeId]

Delete an employee record.

| Property | Value |
|---|---|
| Auth | Admin |
| Success status | 200 |
| Rate limit | default |

**Path parameters**

| field | type | required | constraints |
|---|---|---|---|
| employeeId | string | yes | min 1, max 64 |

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

### PATCH /api/v1/admin/employees/[employeeId]

Update an employee record.

| Property | Value |
|---|---|
| Auth | Admin |
| Success status | 200 |
| Rate limit | default |

**Path parameters**

| field | type | required | constraints |
|---|---|---|---|
| employeeId | string | yes | min 1, max 64 |

**Request body** (application/json)

| field | type | required | constraints |
|---|---|---|---|
| name | string | no | min 1, max 100 |
| email | string | no | max 200 |
| phone | string | no | max 30 |
| roleTitle | string | no | min 1, max 60 |
| employmentType | enum(full_time, part_time, contract) | no |  |
| hourlyRateMinor | integer / null | no |  |
| hiredAt | string | no | min 1 |
| status | enum(active, inactive) | no |  |

**Success response**

    {"success":true,"data":{}}

**Errors**

| status | code | when |
|---|---|---|
| 401 | UNAUTHENTICATED | see [error catalogue](../errors.md) |
| 403 | FORBIDDEN | see [error catalogue](../errors.md) |
| 404 | TENANT_NOT_FOUND | see [error catalogue](../errors.md) |
| 400 | VALIDATION_ERROR | see [error catalogue](../errors.md) |
| 404 | NOT_FOUND | see [error catalogue](../errors.md) |

---

### GET /api/v1/admin/exports/customers

Download the customer list as CSV (up to 5000 records).

| Property | Value |
|---|---|
| Auth | Admin |
| Success status | 200 |
| Rate limit | default |

**Success response**

    "customer_id,name,phone,email,visits,total_spent_minor,...\r\ncus_01HX,Ayesha,+8801700000001,ayesha@example.com,6,48200,...\r\n"

**Errors**

| status | code | when |
|---|---|---|
| 401 | UNAUTHENTICATED | see [error catalogue](../errors.md) |
| 403 | FORBIDDEN | see [error catalogue](../errors.md) |
| 404 | TENANT_NOT_FOUND | see [error catalogue](../errors.md) |
| 400 | VALIDATION_ERROR | see [error catalogue](../errors.md) |

---

### GET /api/v1/admin/exports/orders

Download orders as CSV for a date range (all matching records, up to 5000).

| Property | Value |
|---|---|
| Auth | Admin |
| Success status | 200 |
| Rate limit | default |

**Headers**

| header | requirement |
|---|---|
| Accept | text/csv |

**Query parameters**

| field | type | required | constraints |
|---|---|---|---|
| from | string | no | min 1 |
| to | string | no | min 1 |

**Success response**

    "reference,placed_at,status,channel,table,guest_name,...\r\nORD-4F2A9C,2026-01-01T12:00:00.000Z,completed,takeaway,,A Guest,...\r\n"

**Errors**

| status | code | when |
|---|---|---|
| 401 | UNAUTHENTICATED | see [error catalogue](../errors.md) |
| 403 | FORBIDDEN | see [error catalogue](../errors.md) |
| 404 | TENANT_NOT_FOUND | see [error catalogue](../errors.md) |
| 400 | VALIDATION_ERROR | see [error catalogue](../errors.md) |

---

### GET /api/v1/admin/exports/sales

Download daily sales as CSV for a date range.

| Property | Value |
|---|---|
| Auth | Admin |
| Success status | 200 |
| Rate limit | default |

**Query parameters**

| field | type | required | constraints |
|---|---|---|---|
| from | string | no | min 1 |
| to | string | no | min 1 |

**Success response**

    "date,orders,gross_minor\r\n2026-01-01,12,24500\r\n"

**Errors**

| status | code | when |
|---|---|---|
| 401 | UNAUTHENTICATED | see [error catalogue](../errors.md) |
| 403 | FORBIDDEN | see [error catalogue](../errors.md) |
| 404 | TENANT_NOT_FOUND | see [error catalogue](../errors.md) |
| 400 | VALIDATION_ERROR | see [error catalogue](../errors.md) |

---

### GET /api/v1/admin/finance/summary

Sales, tax, tips, discounts and payment method mix for a range.

| Property | Value |
|---|---|
| Auth | Admin |
| Success status | 200 |
| Rate limit | default |

**Query parameters**

| field | type | required | constraints |
|---|---|---|---|
| from | string | no | min 1 |
| to | string | no | min 1 |

**Success response**

    {"success":true,"data":{"from":"2026-01-01T00:00:00.000Z","to":"2026-01-02T00:00:00.000Z","orders":{"count":12,"grossMinor":24500,"taxMinor":2021,"tipMinor":1800,"discountMinor":0},"payments":{"capturedMinor":24500,"refundedMinor":500,"netMinor":24000,"methods":[{"method":"card","count":9,"totalMinor":20000}]}}}

**Errors**

| status | code | when |
|---|---|---|
| 401 | UNAUTHENTICATED | see [error catalogue](../errors.md) |
| 403 | FORBIDDEN | see [error catalogue](../errors.md) |
| 404 | TENANT_NOT_FOUND | see [error catalogue](../errors.md) |
| 400 | VALIDATION_ERROR | see [error catalogue](../errors.md) |

---

### GET /api/v1/admin/inventory/ingredients

List ingredients with stock levels and low-stock flags.

| Property | Value |
|---|---|
| Auth | Admin |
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

### POST /api/v1/admin/inventory/ingredients

Create an ingredient.

| Property | Value |
|---|---|
| Auth | Admin |
| Success status | 201 |
| Rate limit | default |

**Request body** (application/json)

| field | type | required | constraints |
|---|---|---|---|
| name | string | yes | min 1, max 100 |
| sku | string | yes | min 1, max 40 |
| unit | string | yes | min 1, max 20 |
| category | string | no | max 40 |
| reorderLevel | integer | yes | min 0, max 1000000 |
| quantity | integer | no | min 0, max 1000000 |
| costPerUnitMinor | integer | no | min 0, max 10000000 |

**Success response**

    {"success":true,"data":{}}

**Errors**

| status | code | when |
|---|---|---|
| 401 | UNAUTHENTICATED | see [error catalogue](../errors.md) |
| 403 | FORBIDDEN | see [error catalogue](../errors.md) |
| 404 | TENANT_NOT_FOUND | see [error catalogue](../errors.md) |
| 400 | VALIDATION_ERROR | see [error catalogue](../errors.md) |
| 409 | DUPLICATE | see [error catalogue](../errors.md) |

---

### PATCH /api/v1/admin/inventory/ingredients/[ingredientId]

Update ingredient details, reorder level or active flag.

| Property | Value |
|---|---|
| Auth | Admin |
| Success status | 200 |
| Rate limit | default |

**Path parameters**

| field | type | required | constraints |
|---|---|---|---|
| ingredientId | string | yes | min 1, max 64 |

**Request body** (application/json)

| field | type | required | constraints |
|---|---|---|---|
| name | string | no | min 1, max 100 |
| unit | string | no | min 1, max 20 |
| category | string / null | no |  |
| reorderLevel | integer | no | min 0, max 1000000 |
| costPerUnitMinor | integer | no | min 0, max 10000000 |
| active | boolean | no |  |

**Success response**

    {"success":true,"data":{}}

**Errors**

| status | code | when |
|---|---|---|
| 401 | UNAUTHENTICATED | see [error catalogue](../errors.md) |
| 403 | FORBIDDEN | see [error catalogue](../errors.md) |
| 404 | TENANT_NOT_FOUND | see [error catalogue](../errors.md) |
| 400 | VALIDATION_ERROR | see [error catalogue](../errors.md) |
| 404 | NOT_FOUND | see [error catalogue](../errors.md) |

---

### POST /api/v1/admin/inventory/ingredients/[ingredientId]/movements

Record a stock movement (receipt, waste, adjustment, return).

| Property | Value |
|---|---|
| Auth | Admin |
| Success status | 201 |
| Rate limit | default |

**Path parameters**

| field | type | required | constraints |
|---|---|---|---|
| ingredientId | string | yes | min 1, max 64 |

**Request body** (application/json)

| field | type | required | constraints |
|---|---|---|---|
| type | enum(receipt, waste, adjustment, returned) | yes |  |
| delta | integer | yes | min -1000000, max 1000000 |
| reason | string | no | max 200 |

**Success response**

    {"success":true,"data":{}}

**Errors**

| status | code | when |
|---|---|---|
| 401 | UNAUTHENTICATED | see [error catalogue](../errors.md) |
| 403 | FORBIDDEN | see [error catalogue](../errors.md) |
| 404 | TENANT_NOT_FOUND | see [error catalogue](../errors.md) |
| 400 | VALIDATION_ERROR | see [error catalogue](../errors.md) |
| 404 | NOT_FOUND | see [error catalogue](../errors.md) |

---

### GET /api/v1/admin/inventory/low-stock

Ingredients at or below their reorder level.

| Property | Value |
|---|---|
| Auth | Admin |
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

### GET /api/v1/admin/inventory/movements

List stock movements, newest first.

| Property | Value |
|---|---|
| Auth | Admin |
| Success status | 200 |
| Rate limit | default |

**Query parameters**

| field | type | required | constraints |
|---|---|---|---|
| ingredientId | string | no | min 1, max 64 |
| type | enum(receipt, usage, waste, adjustment, returned) | no |  |
| limit | integer | no | min 1, max 100 |
| cursor | string | no | min 1 |

**Success response**

    {"success":true,"data":{}}

**Errors**

| status | code | when |
|---|---|---|
| 401 | UNAUTHENTICATED | see [error catalogue](../errors.md) |
| 403 | FORBIDDEN | see [error catalogue](../errors.md) |
| 404 | TENANT_NOT_FOUND | see [error catalogue](../errors.md) |

---

### GET /api/v1/admin/invitations

List pending workspace invitations.

| Property | Value |
|---|---|
| Auth | Admin |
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

### POST /api/v1/admin/invitations

Invite a teammate by email and assign their roles.

| Property | Value |
|---|---|
| Auth | Admin |
| Success status | 201 |
| Rate limit | default |

**Request body** (application/json)

| field | type | required | constraints |
|---|---|---|---|
| email | string | yes | max 200 |
| roles | array<enum(Admin, Manager, Waiter, Kitchen)> | yes | min items 1, max items 4 |

**Example request**

    {"email":"sara@acme.test","roles":["Manager"]}

**Success response**

    {"success":true,"data":{"id":"inv_01HX","email":"sara@acme.test","roles":["Manager"],"status":"pending","expiresAt":"2026-01-08T00:00:00.000Z","createdAt":"2026-01-01T00:00:00.000Z"}}

**Errors**

| status | code | when |
|---|---|---|
| 400 | VALIDATION_ERROR | see [error catalogue](../errors.md) |
| 401 | UNAUTHENTICATED | see [error catalogue](../errors.md) |
| 403 | FORBIDDEN | see [error catalogue](../errors.md) |
| 409 | DUPLICATE | see [error catalogue](../errors.md) |
| 409 | STATE_CONFLICT | see [error catalogue](../errors.md) |
| 404 | TENANT_NOT_FOUND | see [error catalogue](../errors.md) |

---

### DELETE /api/v1/admin/invitations/[invitationId]

Revoke a pending invitation.

| Property | Value |
|---|---|
| Auth | Admin |
| Success status | 200 |
| Rate limit | default |

**Path parameters**

| field | type | required | constraints |
|---|---|---|---|
| invitationId | string | yes | min 1, max 64 |

**Success response**

    {"success":true,"data":{}}

**Errors**

| status | code | when |
|---|---|---|
| 401 | UNAUTHENTICATED | see [error catalogue](../errors.md) |
| 403 | FORBIDDEN | see [error catalogue](../errors.md) |
| 404 | NOT_FOUND | see [error catalogue](../errors.md) |
| 404 | TENANT_NOT_FOUND | see [error catalogue](../errors.md) |

---

### GET /api/v1/admin/kds/tickets

Read the kitchen queue as a monitor (no transitions).

| Property | Value |
|---|---|
| Auth | Admin |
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

### GET /api/v1/admin/members

List workspace members with their roles.

| Property | Value |
|---|---|
| Auth | Admin |
| Success status | 200 |
| Rate limit | default |

**Success response**

    {"success":true,"data":[{"id":"mem_01HX","userId":"usr_01HX","name":"Riley Davis","email":"riley@acme.test","role":"admin","roles":["Admin"],"isActive":true,"createdAt":"2026-01-01T00:00:00.000Z"}]}

**Errors**

| status | code | when |
|---|---|---|
| 401 | UNAUTHENTICATED | see [error catalogue](../errors.md) |
| 403 | FORBIDDEN | see [error catalogue](../errors.md) |
| 404 | TENANT_NOT_FOUND | see [error catalogue](../errors.md) |

---

### PATCH /api/v1/admin/members/[memberId]

Replace a member's roles or activation (last-admin protected).

| Property | Value |
|---|---|
| Auth | Admin |
| Success status | 200 |
| Rate limit | default |

**Path parameters**

| field | type | required | constraints |
|---|---|---|---|
| memberId | string | yes | min 1, max 64 |

**Request body** (application/json)

| field | type | required | constraints |
|---|---|---|---|
| roles | array<enum(Admin, Manager, Waiter, Kitchen)> | no | min items 1, max items 4 |
| isActive | boolean | no |  |

**Example request**

    {"roles":["Manager"],"isActive":true}

**Success response**

    {"success":true,"data":{"id":"mem_01HX","userId":"usr_01HX","name":"Sara Chen","email":"sara@acme.test","role":"member","roles":["Manager","Waiter"],"isActive":true,"createdAt":"2026-01-01T00:00:00.000Z"}}

**Errors**

| status | code | when |
|---|---|---|
| 400 | VALIDATION_ERROR | see [error catalogue](../errors.md) |
| 401 | UNAUTHENTICATED | see [error catalogue](../errors.md) |
| 403 | FORBIDDEN | see [error catalogue](../errors.md) |
| 404 | NOT_FOUND | see [error catalogue](../errors.md) |
| 409 | STATE_CONFLICT | see [error catalogue](../errors.md) |
| 404 | TENANT_NOT_FOUND | see [error catalogue](../errors.md) |

---

### GET /api/v1/admin/menu

Read the full menu: categories with items, including unavailable ones.

| Property | Value |
|---|---|
| Auth | Admin |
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

### POST /api/v1/admin/menu/categories

Create a menu category (slug is derived from the name).

| Property | Value |
|---|---|
| Auth | Admin |
| Success status | 201 |
| Rate limit | default |

**Request body** (application/json)

| field | type | required | constraints |
|---|---|---|---|
| name | string | yes | min 1, max 100 |
| position | integer | no | min 0, max 9999 |

**Success response**

    {"success":true,"data":{}}

**Errors**

| status | code | when |
|---|---|---|
| 400 | VALIDATION_ERROR | see [error catalogue](../errors.md) |
| 401 | UNAUTHENTICATED | see [error catalogue](../errors.md) |
| 403 | FORBIDDEN | see [error catalogue](../errors.md) |
| 409 | DUPLICATE | see [error catalogue](../errors.md) |
| 404 | TENANT_NOT_FOUND | see [error catalogue](../errors.md) |

---

### DELETE /api/v1/admin/menu/categories/[categoryId]

Delete an empty category; categories with items are rejected.

| Property | Value |
|---|---|
| Auth | Admin |
| Success status | 200 |
| Rate limit | default |

**Path parameters**

| field | type | required | constraints |
|---|---|---|---|
| categoryId | string | yes | min 1, max 64 |

**Success response**

    {"success":true,"data":{}}

**Errors**

| status | code | when |
|---|---|---|
| 401 | UNAUTHENTICATED | see [error catalogue](../errors.md) |
| 403 | FORBIDDEN | see [error catalogue](../errors.md) |
| 404 | NOT_FOUND | see [error catalogue](../errors.md) |
| 409 | STATE_CONFLICT | see [error catalogue](../errors.md) |
| 404 | TENANT_NOT_FOUND | see [error catalogue](../errors.md) |

---

### PATCH /api/v1/admin/menu/categories/[categoryId]

Rename, reorder or (de)activate a category.

| Property | Value |
|---|---|
| Auth | Admin |
| Success status | 200 |
| Rate limit | default |

**Path parameters**

| field | type | required | constraints |
|---|---|---|---|
| categoryId | string | yes | min 1, max 64 |

**Request body** (application/json)

| field | type | required | constraints |
|---|---|---|---|
| name | string | no | min 1, max 100 |
| position | integer | no | min 0, max 9999 |
| active | boolean | no |  |

**Success response**

    {"success":true,"data":{}}

**Errors**

| status | code | when |
|---|---|---|
| 400 | VALIDATION_ERROR | see [error catalogue](../errors.md) |
| 401 | UNAUTHENTICATED | see [error catalogue](../errors.md) |
| 403 | FORBIDDEN | see [error catalogue](../errors.md) |
| 404 | NOT_FOUND | see [error catalogue](../errors.md) |
| 404 | TENANT_NOT_FOUND | see [error catalogue](../errors.md) |

---

### POST /api/v1/admin/menu/items

Create a menu item in one of the workspace's categories.

| Property | Value |
|---|---|
| Auth | Admin |
| Success status | 201 |
| Rate limit | default |

**Request body** (application/json)

| field | type | required | constraints |
|---|---|---|---|
| categoryId | string | yes | min 1 |
| name | string | yes | min 1, max 100 |
| description | string | no | max 500 |
| priceMinor | integer | yes | min 0, max 10000000 |
| station | string | no | min 1, max 40 |
| available | boolean | no |  |
| featured | boolean | no |  |
| position | integer | no | min 0, max 9999 |

**Success response**

    {"success":true,"data":{}}

**Errors**

| status | code | when |
|---|---|---|
| 400 | VALIDATION_ERROR | see [error catalogue](../errors.md) |
| 401 | UNAUTHENTICATED | see [error catalogue](../errors.md) |
| 403 | FORBIDDEN | see [error catalogue](../errors.md) |
| 404 | NOT_FOUND | see [error catalogue](../errors.md) |
| 404 | TENANT_NOT_FOUND | see [error catalogue](../errors.md) |

---

### DELETE /api/v1/admin/menu/items/[itemId]

Delete a menu item.

| Property | Value |
|---|---|
| Auth | Admin |
| Success status | 200 |
| Rate limit | default |

**Path parameters**

| field | type | required | constraints |
|---|---|---|---|
| itemId | string | yes | min 1, max 64 |

**Success response**

    {"success":true,"data":{}}

**Errors**

| status | code | when |
|---|---|---|
| 401 | UNAUTHENTICATED | see [error catalogue](../errors.md) |
| 403 | FORBIDDEN | see [error catalogue](../errors.md) |
| 404 | NOT_FOUND | see [error catalogue](../errors.md) |
| 404 | TENANT_NOT_FOUND | see [error catalogue](../errors.md) |

---

### PATCH /api/v1/admin/menu/items/[itemId]

Update a menu item's details, price, station or category.

| Property | Value |
|---|---|
| Auth | Admin |
| Success status | 200 |
| Rate limit | default |

**Path parameters**

| field | type | required | constraints |
|---|---|---|---|
| itemId | string | yes | min 1, max 64 |

**Request body** (application/json)

| field | type | required | constraints |
|---|---|---|---|
| categoryId | string | no | min 1 |
| name | string | no | min 1, max 100 |
| description | string | no | max 500 |
| priceMinor | integer | no | min 0, max 10000000 |
| station | string | no | min 1, max 40 |
| available | boolean | no |  |
| featured | boolean | no |  |
| position | integer | no | min 0, max 9999 |

**Success response**

    {"success":true,"data":{}}

**Errors**

| status | code | when |
|---|---|---|
| 400 | VALIDATION_ERROR | see [error catalogue](../errors.md) |
| 401 | UNAUTHENTICATED | see [error catalogue](../errors.md) |
| 403 | FORBIDDEN | see [error catalogue](../errors.md) |
| 404 | NOT_FOUND | see [error catalogue](../errors.md) |
| 404 | TENANT_NOT_FOUND | see [error catalogue](../errors.md) |

---

### PATCH /api/v1/admin/menu/items/[itemId]/availability

Mark an item available or sold out (optionally until a time).

| Property | Value |
|---|---|
| Auth | Admin |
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
| 404 | NOT_FOUND | see [error catalogue](../errors.md) |
| 404 | TENANT_NOT_FOUND | see [error catalogue](../errors.md) |

---

### GET /api/v1/admin/menu/items/[itemId]/recipe

Read a menu item's recipe lines.

| Property | Value |
|---|---|
| Auth | Admin |
| Success status | 200 |
| Rate limit | default |

**Path parameters**

| field | type | required | constraints |
|---|---|---|---|
| itemId | string | yes | min 1, max 64 |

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

### PUT /api/v1/admin/menu/items/[itemId]/recipe

Replace a menu item's recipe (empty lines clears it).

| Property | Value |
|---|---|
| Auth | Admin |
| Success status | 200 |
| Rate limit | default |

**Path parameters**

| field | type | required | constraints |
|---|---|---|---|
| itemId | string | yes | min 1, max 64 |

**Request body** (application/json)

| field | type | required | constraints |
|---|---|---|---|
| lines | array<object> | yes | max items 100 |

**Success response**

    {"success":true,"data":{}}

**Errors**

| status | code | when |
|---|---|---|
| 401 | UNAUTHENTICATED | see [error catalogue](../errors.md) |
| 403 | FORBIDDEN | see [error catalogue](../errors.md) |
| 404 | TENANT_NOT_FOUND | see [error catalogue](../errors.md) |
| 400 | VALIDATION_ERROR | see [error catalogue](../errors.md) |
| 404 | NOT_FOUND | see [error catalogue](../errors.md) |

---

### GET /api/v1/admin/offers

List offers with redemption counts.

| Property | Value |
|---|---|
| Auth | Admin |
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

### POST /api/v1/admin/offers

Create an offer (code is unique per workspace).

| Property | Value |
|---|---|
| Auth | Admin |
| Success status | 201 |
| Rate limit | default |

**Request body** (application/json)

| field | type | required | constraints |
|---|---|---|---|
| code | string | yes | min 3, max 24 |
| title | string | yes | min 1, max 100 |
| description | string | no | max 500 |
| type | enum(percent, fixed) | yes |  |
| value | integer | yes | min 0, max 100000 |
| minOrderMinor | integer | no | min 0, max 10000000 |
| startsAt | string / null | no |  |
| endsAt | string / null | no |  |
| active | boolean | no |  |
| maxRedemptions | integer / null | no |  |

**Success response**

    {"success":true,"data":{}}

**Errors**

| status | code | when |
|---|---|---|
| 401 | UNAUTHENTICATED | see [error catalogue](../errors.md) |
| 403 | FORBIDDEN | see [error catalogue](../errors.md) |
| 404 | TENANT_NOT_FOUND | see [error catalogue](../errors.md) |
| 400 | VALIDATION_ERROR | see [error catalogue](../errors.md) |
| 409 | DUPLICATE | see [error catalogue](../errors.md) |

---

### DELETE /api/v1/admin/offers/[offerId]

Delete an offer (past redemptions keep their snapshot amount).

| Property | Value |
|---|---|
| Auth | Admin |
| Success status | 200 |
| Rate limit | default |

**Path parameters**

| field | type | required | constraints |
|---|---|---|---|
| offerId | string | yes | min 1, max 64 |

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

### PATCH /api/v1/admin/offers/[offerId]

Update an offer's window, value or limits.

| Property | Value |
|---|---|
| Auth | Admin |
| Success status | 200 |
| Rate limit | default |

**Path parameters**

| field | type | required | constraints |
|---|---|---|---|
| offerId | string | yes | min 1, max 64 |

**Request body** (application/json)

| field | type | required | constraints |
|---|---|---|---|
| code | string | no | min 3, max 24 |
| title | string | no | min 1, max 100 |
| description | string | no | max 500 |
| type | enum(percent, fixed) | no |  |
| value | integer | no | min 0, max 100000 |
| minOrderMinor | integer | no | min 0, max 10000000 |
| startsAt | string / null | no |  |
| endsAt | string / null | no |  |
| active | boolean | no |  |
| maxRedemptions | integer / null | no |  |

**Success response**

    {"success":true,"data":{}}

**Errors**

| status | code | when |
|---|---|---|
| 401 | UNAUTHENTICATED | see [error catalogue](../errors.md) |
| 403 | FORBIDDEN | see [error catalogue](../errors.md) |
| 404 | TENANT_NOT_FOUND | see [error catalogue](../errors.md) |
| 400 | VALIDATION_ERROR | see [error catalogue](../errors.md) |
| 404 | NOT_FOUND | see [error catalogue](../errors.md) |

---

### GET /api/v1/admin/orders

List every order in the workspace.

| Property | Value |
|---|---|
| Auth | Admin |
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
| 404 | TENANT_NOT_FOUND | see [error catalogue](../errors.md) |

---

### GET /api/v1/admin/orders/[orderId]

Read any order in the workspace.

| Property | Value |
|---|---|
| Auth | Admin |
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
| 404 | NOT_FOUND | see [error catalogue](../errors.md) |
| 404 | TENANT_NOT_FOUND | see [error catalogue](../errors.md) |

---

### POST /api/v1/admin/orders/[orderId]/cancel

Cancel an order on behalf of the restaurant.

| Property | Value |
|---|---|
| Auth | Admin |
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
| 400 | VALIDATION_ERROR | see [error catalogue](../errors.md) |
| 404 | NOT_FOUND | see [error catalogue](../errors.md) |
| 409 | STATE_CONFLICT | see [error catalogue](../errors.md) |
| 404 | TENANT_NOT_FOUND | see [error catalogue](../errors.md) |

---

### GET /api/v1/admin/payments

List captured payments and refunds.

| Property | Value |
|---|---|
| Auth | Admin |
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
| 404 | TENANT_NOT_FOUND | see [error catalogue](../errors.md) |

---

### POST /api/v1/admin/payments/[paymentId]/refund

Refund part or all of a captured payment (Admin only).

| Property | Value |
|---|---|
| Auth | Admin |
| Success status | 200 |
| Rate limit | default |

**Headers**

| header | requirement |
|---|---|
| Idempotency-Key | optional; when supplied, replay returns the original refund |

**Path parameters**

| field | type | required | constraints |
|---|---|---|---|
| paymentId | string | yes | min 1, max 64 |

**Request body** (application/json)

| field | type | required | constraints |
|---|---|---|---|
| amountMinor | integer | yes | min 1, max 10000000 |
| reason | string | yes | min 3, max 500 |

**Example request**

    {"amountMinor":1200,"reason":"Customer complaint"}

**Success response**

    {"success":true,"data":{}}

**Errors**

| status | code | when |
|---|---|---|
| 400 | VALIDATION_ERROR | see [error catalogue](../errors.md) |
| 401 | UNAUTHENTICATED | see [error catalogue](../errors.md) |
| 403 | FORBIDDEN | see [error catalogue](../errors.md) |
| 404 | NOT_FOUND | see [error catalogue](../errors.md) |
| 409 | STATE_CONFLICT | see [error catalogue](../errors.md) |
| 404 | TENANT_NOT_FOUND | see [error catalogue](../errors.md) |
| 409 | IDEMPOTENCY_CONFLICT | see [error catalogue](../errors.md) |

---

### GET /api/v1/admin/reports/branches/comparison

Per-branch sales, channel and payment comparison with period deltas.

| Property | Value |
|---|---|
| Auth | Admin |
| Success status | 200 |
| Rate limit | default |

**Query parameters**

| field | type | required | constraints |
|---|---|---|---|
| from | string | no | min 1 |
| to | string | no | min 1 |

**Success response**

    {"success":true,"data":{"from":"2026-01-01T00:00:00.000Z","to":"2026-01-31T00:00:00.000Z","previousFrom":"2025-12-02T00:00:00.000Z","previousTo":"2026-01-01T00:00:00.000Z","mixedCurrency":false,"currencies":["USD"],"branches":[{"branchId":"br_main","name":"Main Dining","currency":"USD","orders":42,"cancelled":1,"grossMinor":128000,"discountMinor":4200,"netMinor":123800,"avgTicketMinor":2948,"channels":{"dine_in":30,"takeaway":8,"delivery":4},"delta":{"ordersPct":12.5,"grossPct":9.1,"netPct":8.8,"avgTicketPct":-3.1,"cancelledPct":null},"topItems":[{"menuItemId":"item_burger","name":"Grilled Chicken Burger","quantity":18,"revenueMinor":27900}],"payments":{"capturedMinor":120000,"refundedMinor":1200,"methods":[{"method":"card","count":30,"totalMinor":90000}]}}],"totals":{"currency":"USD","orders":42,"cancelled":1,"grossMinor":128000,"discountMinor":4200,"netMinor":123800,"avgTicketMinor":2948,"channels":{"dine_in":30,"takeaway":8,"delivery":4},"delta":{"ordersPct":12.5,"grossPct":9.1,"netPct":8.8,"avgTicketPct":-3.1,"cancelledPct":null}},"currencyTotals":[{"currency":"USD","orders":42,"cancelled":1,"grossMinor":128000,"discountMinor":4200,"netMinor":123800,"avgTicketMinor":2948,"channels":{"dine_in":30,"takeaway":8,"delivery":4},"delta":{"ordersPct":12.5,"grossPct":9.1,"netPct":8.8,"avgTicketPct":-3.1,"cancelledPct":null}}]}}

**Errors**

| status | code | when |
|---|---|---|
| 401 | UNAUTHENTICATED | see [error catalogue](../errors.md) |
| 403 | FORBIDDEN | see [error catalogue](../errors.md) |
| 404 | TENANT_NOT_FOUND | see [error catalogue](../errors.md) |
| 400 | VALIDATION_ERROR | see [error catalogue](../errors.md) |

---

### GET /api/v1/admin/reports/menu-performance

Best-selling menu items by quantity and revenue.

| Property | Value |
|---|---|
| Auth | Admin |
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

---

### GET /api/v1/admin/reports/sales

Daily order counts and gross sales for a range.

| Property | Value |
|---|---|
| Auth | Admin |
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

---

### GET /api/v1/admin/reservations

List reservations with optional status and date range filters.

| Property | Value |
|---|---|
| Auth | Admin |
| Success status | 200 |
| Rate limit | default |

**Query parameters**

| field | type | required | constraints |
|---|---|---|---|
| status | enum(pending, confirmed, seated, completed, cancelled, no_show) | no |  |
| from | string | no | min 1 |
| to | string | no | min 1 |
| limit | integer | no | min 1, max 200 |

**Success response**

    {"success":true,"data":{}}

**Errors**

| status | code | when |
|---|---|---|
| 401 | UNAUTHENTICATED | see [error catalogue](../errors.md) |
| 403 | FORBIDDEN | see [error catalogue](../errors.md) |
| 404 | TENANT_NOT_FOUND | see [error catalogue](../errors.md) |
| 400 | VALIDATION_ERROR | see [error catalogue](../errors.md) |

---

### POST /api/v1/admin/reservations/[reservationId]/cancel

Cancel a reservation with a reason, releasing its table.

| Property | Value |
|---|---|
| Auth | Admin |
| Success status | 200 |
| Rate limit | default |

**Path parameters**

| field | type | required | constraints |
|---|---|---|---|
| reservationId | string | yes | min 1, max 64 |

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
| 404 | TENANT_NOT_FOUND | see [error catalogue](../errors.md) |
| 400 | VALIDATION_ERROR | see [error catalogue](../errors.md) |
| 404 | NOT_FOUND | see [error catalogue](../errors.md) |
| 409 | STATE_CONFLICT | see [error catalogue](../errors.md) |

---

### POST /api/v1/admin/reservations/[reservationId]/confirm

Confirm a pending reservation and hold its table.

| Property | Value |
|---|---|
| Auth | Admin |
| Success status | 200 |
| Rate limit | default |

**Path parameters**

| field | type | required | constraints |
|---|---|---|---|
| reservationId | string | yes | min 1, max 64 |

**Success response**

    {"success":true,"data":{}}

**Errors**

| status | code | when |
|---|---|---|
| 401 | UNAUTHENTICATED | see [error catalogue](../errors.md) |
| 403 | FORBIDDEN | see [error catalogue](../errors.md) |
| 404 | TENANT_NOT_FOUND | see [error catalogue](../errors.md) |
| 404 | NOT_FOUND | see [error catalogue](../errors.md) |
| 409 | STATE_CONFLICT | see [error catalogue](../errors.md) |

---

### POST /api/v1/admin/reservations/[reservationId]/seat

Seat a reservation, opening the table session.

| Property | Value |
|---|---|
| Auth | Admin |
| Success status | 200 |
| Rate limit | default |

**Path parameters**

| field | type | required | constraints |
|---|---|---|---|
| reservationId | string | yes | min 1, max 64 |

**Success response**

    {"success":true,"data":{}}

**Errors**

| status | code | when |
|---|---|---|
| 401 | UNAUTHENTICATED | see [error catalogue](../errors.md) |
| 403 | FORBIDDEN | see [error catalogue](../errors.md) |
| 404 | TENANT_NOT_FOUND | see [error catalogue](../errors.md) |
| 404 | NOT_FOUND | see [error catalogue](../errors.md) |
| 409 | STATE_CONFLICT | see [error catalogue](../errors.md) |

---

### GET /api/v1/admin/reviews

List guest reviews, including hidden ones.

| Property | Value |
|---|---|
| Auth | Admin |
| Success status | 200 |
| Rate limit | default |

**Query parameters**

| field | type | required | constraints |
|---|---|---|---|
| status | enum(visible, hidden) | no |  |
| limit | integer | no | min 1, max 100 |
| cursor | string | no | min 1 |

**Success response**

    {"success":true,"data":{}}

**Errors**

| status | code | when |
|---|---|---|
| 401 | UNAUTHENTICATED | see [error catalogue](../errors.md) |
| 403 | FORBIDDEN | see [error catalogue](../errors.md) |
| 404 | TENANT_NOT_FOUND | see [error catalogue](../errors.md) |

---

### PATCH /api/v1/admin/reviews/[reviewId]

Hide or unhide a guest review on the storefront.

| Property | Value |
|---|---|
| Auth | Admin |
| Success status | 200 |
| Rate limit | default |

**Path parameters**

| field | type | required | constraints |
|---|---|---|---|
| reviewId | string | yes | min 1, max 64 |

**Request body** (application/json)

| field | type | required | constraints |
|---|---|---|---|
| status | enum(visible, hidden) | yes |  |

**Success response**

    {"success":true,"data":{}}

**Errors**

| status | code | when |
|---|---|---|
| 401 | UNAUTHENTICATED | see [error catalogue](../errors.md) |
| 403 | FORBIDDEN | see [error catalogue](../errors.md) |
| 404 | TENANT_NOT_FOUND | see [error catalogue](../errors.md) |
| 400 | VALIDATION_ERROR | see [error catalogue](../errors.md) |
| 404 | NOT_FOUND | see [error catalogue](../errors.md) |

---

### GET /api/v1/admin/service-requests

Monitor guest calls across the workspace.

| Property | Value |
|---|---|
| Auth | Admin |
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
| 404 | TENANT_NOT_FOUND | see [error catalogue](../errors.md) |

---

### POST /api/v1/admin/service-requests/[requestId]/acknowledge

Acknowledge a guest call as the admin.

| Property | Value |
|---|---|
| Auth | Admin |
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
| 404 | NOT_FOUND | see [error catalogue](../errors.md) |
| 409 | STATE_CONFLICT | see [error catalogue](../errors.md) |
| 404 | TENANT_NOT_FOUND | see [error catalogue](../errors.md) |

---

### POST /api/v1/admin/service-requests/[requestId]/resolve

Resolve a guest call as the admin.

| Property | Value |
|---|---|
| Auth | Admin |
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
| 404 | NOT_FOUND | see [error catalogue](../errors.md) |
| 409 | STATE_CONFLICT | see [error catalogue](../errors.md) |
| 404 | TENANT_NOT_FOUND | see [error catalogue](../errors.md) |

---

### GET /api/v1/admin/settings

Read the current workspace settings.

| Property | Value |
|---|---|
| Auth | Admin |
| Success status | 200 |
| Rate limit | default |

**Success response**

    {"success":true,"data":{"id":"org_01HX","name":"Acme Bistro","slug":"acme-bistro","timezone":"America/Los_Angeles","defaultCurrency":"USD"}}

**Errors**

| status | code | when |
|---|---|---|
| 401 | UNAUTHENTICATED | see [error catalogue](../errors.md) |
| 403 | FORBIDDEN | see [error catalogue](../errors.md) |
| 404 | TENANT_NOT_FOUND | see [error catalogue](../errors.md) |

---

### PATCH /api/v1/admin/settings

Update workspace name, timezone and default currency.

| Property | Value |
|---|---|
| Auth | Admin |
| Success status | 200 |
| Rate limit | default |

**Request body** (application/json)

| field | type | required | constraints |
|---|---|---|---|
| name | string | yes | min 1, max 100 |
| timezone | string | yes | min 1, max 100 |
| defaultCurrency | enum(USD, BDT) | yes |  |

**Example request**

    {"name":"Acme Bistro","timezone":"America/Los_Angeles","defaultCurrency":"USD"}

**Success response**

    {"success":true,"data":{"id":"org_01HX","name":"Acme Bistro","slug":"acme-bistro","timezone":"America/Los_Angeles","defaultCurrency":"USD"}}

**Errors**

| status | code | when |
|---|---|---|
| 400 | VALIDATION_ERROR | see [error catalogue](../errors.md) |
| 401 | UNAUTHENTICATED | see [error catalogue](../errors.md) |
| 403 | FORBIDDEN | see [error catalogue](../errors.md) |
| 404 | TENANT_NOT_FOUND | see [error catalogue](../errors.md) |

---

### GET /api/v1/admin/shifts

List scheduled shifts for a date range, optionally for one employee.

| Property | Value |
|---|---|
| Auth | Admin |
| Success status | 200 |
| Rate limit | default |

**Query parameters**

| field | type | required | constraints |
|---|---|---|---|
| from | string | no | min 1 |
| to | string | no | min 1 |
| employeeId | string | no | min 1, max 64 |

**Success response**

    {"success":true,"data":[{"id":"sh_01HX","employeeId":"emp_01HX","employeeName":"Ayesha Rahman","startsAt":"2026-01-01T17:00:00.000Z","endsAt":"2026-01-02T01:00:00.000Z","roleTitle":"Waiter","station":"Floor","zone":"Main","notes":null,"status":"scheduled"}]}

**Errors**

| status | code | when |
|---|---|---|
| 401 | UNAUTHENTICATED | see [error catalogue](../errors.md) |
| 403 | FORBIDDEN | see [error catalogue](../errors.md) |
| 404 | TENANT_NOT_FOUND | see [error catalogue](../errors.md) |
| 400 | VALIDATION_ERROR | see [error catalogue](../errors.md) |

---

### POST /api/v1/admin/shifts

Schedule a shift for an employee.

| Property | Value |
|---|---|
| Auth | Admin |
| Success status | 201 |
| Rate limit | default |

**Request body** (application/json)

| field | type | required | constraints |
|---|---|---|---|
| employeeId | string | yes | min 1, max 64 |
| startsAt | string | yes | min 1, max 64 |
| endsAt | string | yes | min 1, max 64 |
| roleTitle | string | no | max 60 |
| station | string | no | max 60 |
| zone | string | no | max 60 |
| notes | string | no | max 500 |

**Example request**

    {"employeeId":"emp_01HX","startsAt":"2026-01-01T17:00:00.000Z","endsAt":"2026-01-02T01:00:00.000Z","roleTitle":"Waiter","station":"Floor"}

**Success response**

    {"success":true,"data":{}}

**Errors**

| status | code | when |
|---|---|---|
| 401 | UNAUTHENTICATED | see [error catalogue](../errors.md) |
| 403 | FORBIDDEN | see [error catalogue](../errors.md) |
| 404 | TENANT_NOT_FOUND | see [error catalogue](../errors.md) |
| 400 | VALIDATION_ERROR | see [error catalogue](../errors.md) |
| 404 | NOT_FOUND | see [error catalogue](../errors.md) |
| 409 | STATE_CONFLICT | see [error catalogue](../errors.md) |

---

### DELETE /api/v1/admin/shifts/[shiftId]

Delete a shift.

| Property | Value |
|---|---|
| Auth | Admin |
| Success status | 200 |
| Rate limit | default |

**Path parameters**

| field | type | required | constraints |
|---|---|---|---|
| shiftId | string | yes | min 1, max 64 |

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

### PATCH /api/v1/admin/shifts/[shiftId]

Reschedule or update a shift.

| Property | Value |
|---|---|
| Auth | Admin |
| Success status | 200 |
| Rate limit | default |

**Path parameters**

| field | type | required | constraints |
|---|---|---|---|
| shiftId | string | yes | min 1, max 64 |

**Request body** (application/json)

| field | type | required | constraints |
|---|---|---|---|
| startsAt | string | no | min 1, max 64 |
| endsAt | string | no | min 1, max 64 |
| roleTitle | string / null | no |  |
| station | string / null | no |  |
| zone | string / null | no |  |
| notes | string / null | no |  |
| status | enum(scheduled, completed, cancelled) | no |  |

**Success response**

    {"success":true,"data":{}}

**Errors**

| status | code | when |
|---|---|---|
| 401 | UNAUTHENTICATED | see [error catalogue](../errors.md) |
| 403 | FORBIDDEN | see [error catalogue](../errors.md) |
| 404 | TENANT_NOT_FOUND | see [error catalogue](../errors.md) |
| 400 | VALIDATION_ERROR | see [error catalogue](../errors.md) |
| 404 | NOT_FOUND | see [error catalogue](../errors.md) |
| 409 | STATE_CONFLICT | see [error catalogue](../errors.md) |

---

### GET /api/v1/admin/tables

List tables with their open session, if any.

| Property | Value |
|---|---|
| Auth | Admin |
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

### POST /api/v1/admin/tables

Create a table on the floor plan.

| Property | Value |
|---|---|
| Auth | Admin |
| Success status | 201 |
| Rate limit | default |

**Request body** (application/json)

| field | type | required | constraints |
|---|---|---|---|
| label | string | yes | min 1, max 40 |
| branchId | string | no | min 1 |
| zone | string | no | min 1, max 60 |
| seats | integer | yes | min 1, max 30 |
| position | integer | no | min 0, max 999 |

**Success response**

    {"success":true,"data":{}}

**Errors**

| status | code | when |
|---|---|---|
| 400 | VALIDATION_ERROR | see [error catalogue](../errors.md) |
| 401 | UNAUTHENTICATED | see [error catalogue](../errors.md) |
| 403 | FORBIDDEN | see [error catalogue](../errors.md) |
| 409 | DUPLICATE | see [error catalogue](../errors.md) |
| 404 | TENANT_NOT_FOUND | see [error catalogue](../errors.md) |

---

### DELETE /api/v1/admin/tables/[tableId]

Delete a table; tables with an open session are rejected.

| Property | Value |
|---|---|
| Auth | Admin |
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
| 404 | NOT_FOUND | see [error catalogue](../errors.md) |
| 409 | STATE_CONFLICT | see [error catalogue](../errors.md) |
| 404 | TENANT_NOT_FOUND | see [error catalogue](../errors.md) |

---

### PATCH /api/v1/admin/tables/[tableId]

Rename, resize or move a table on the floor plan.

| Property | Value |
|---|---|
| Auth | Admin |
| Success status | 200 |
| Rate limit | default |

**Path parameters**

| field | type | required | constraints |
|---|---|---|---|
| tableId | string | yes | min 1, max 64 |

**Request body** (application/json)

| field | type | required | constraints |
|---|---|---|---|
| label | string | no | min 1, max 40 |
| zone | string | no | min 1, max 60 |
| seats | integer | no | min 1, max 30 |
| position | integer | no | min 0, max 999 |

**Success response**

    {"success":true,"data":{}}

**Errors**

| status | code | when |
|---|---|---|
| 400 | VALIDATION_ERROR | see [error catalogue](../errors.md) |
| 401 | UNAUTHENTICATED | see [error catalogue](../errors.md) |
| 403 | FORBIDDEN | see [error catalogue](../errors.md) |
| 404 | NOT_FOUND | see [error catalogue](../errors.md) |
| 409 | DUPLICATE | see [error catalogue](../errors.md) |
| 404 | TENANT_NOT_FOUND | see [error catalogue](../errors.md) |

---

### GET /api/v1/admin/tables/[tableId]/qr

Read a table's current QR token, URL and status.

| Property | Value |
|---|---|
| Auth | Admin |
| Success status | 200 |
| Rate limit | default |

**Path parameters**

| field | type | required | constraints |
|---|---|---|---|
| tableId | string | yes | min 1, max 64 |

**Success response**

    {"success":true,"data":{"tableId":"tbl_01HX","version":2,"status":"active","token":"base64url(payload).base64url(hmac)","url":"https://demo.example.com/t/base64url(payload).base64url(hmac)","revokedAt":null,"ttlDays":0}}

**Errors**

| status | code | when |
|---|---|---|
| 401 | UNAUTHENTICATED | see [error catalogue](../errors.md) |
| 403 | FORBIDDEN | see [error catalogue](../errors.md) |
| 404 | NOT_FOUND | see [error catalogue](../errors.md) |
| 404 | TENANT_NOT_FOUND | see [error catalogue](../errors.md) |

---

### POST /api/v1/admin/tables/[tableId]/qr

Generate or rotate a table's QR token; previously printed codes stop resolving.

| Property | Value |
|---|---|
| Auth | Admin |
| Success status | 200 |
| Rate limit | default |

**Path parameters**

| field | type | required | constraints |
|---|---|---|---|
| tableId | string | yes | min 1, max 64 |

**Success response**

    {"success":true,"data":{"tableId":"tbl_01HX","version":2,"status":"active","token":"base64url(payload).base64url(hmac)","url":"https://demo.example.com/t/base64url(payload).base64url(hmac)","revokedAt":null,"ttlDays":0}}

**Errors**

| status | code | when |
|---|---|---|
| 401 | UNAUTHENTICATED | see [error catalogue](../errors.md) |
| 403 | FORBIDDEN | see [error catalogue](../errors.md) |
| 404 | NOT_FOUND | see [error catalogue](../errors.md) |
| 404 | TENANT_NOT_FOUND | see [error catalogue](../errors.md) |

---

### POST /api/v1/admin/tables/[tableId]/qr/revoke

Revoke the current table QR token without changing its version.

| Property | Value |
|---|---|
| Auth | Admin |
| Success status | 200 |
| Rate limit | default |

**Path parameters**

| field | type | required | constraints |
|---|---|---|---|
| tableId | string | yes | min 1, max 64 |

**Success response**

    {"success":true,"data":{"tableId":"tbl_01HX","version":2,"status":"revoked","token":"base64url(payload).base64url(hmac)","url":"https://demo.example.com/t/base64url(payload).base64url(hmac)","revokedAt":"2026-01-01T12:00:00.000Z","ttlDays":0}}

**Errors**

| status | code | when |
|---|---|---|
| 401 | UNAUTHENTICATED | see [error catalogue](../errors.md) |
| 403 | FORBIDDEN | see [error catalogue](../errors.md) |
| 404 | NOT_FOUND | see [error catalogue](../errors.md) |
| 404 | TENANT_NOT_FOUND | see [error catalogue](../errors.md) |
