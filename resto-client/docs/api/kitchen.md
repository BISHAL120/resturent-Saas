# Kitchen API

Generated from route contracts. Do not edit by hand - run pnpm docs:api.

All responses use the envelope documented in [README.md](README.md).

### POST /api/v1/kitchen/items/[itemId]/ready

Mark a preparing item ready for service.

| Property | Value |
|---|---|
| Auth | Kitchen |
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
| 403 | SUBSCRIPTION_INACTIVE | see [error catalogue](../errors.md) |
| 404 | TENANT_NOT_FOUND | see [error catalogue](../errors.md) |
| 404 | NOT_FOUND | see [error catalogue](../errors.md) |
| 409 | STATE_CONFLICT | see [error catalogue](../errors.md) |
| 403 | TENANT_MISMATCH | see [error catalogue](../errors.md) |

---

### POST /api/v1/kitchen/items/[itemId]/start

Start preparing a pending item on an accepted order.

| Property | Value |
|---|---|
| Auth | Kitchen |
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
| 403 | SUBSCRIPTION_INACTIVE | see [error catalogue](../errors.md) |
| 404 | TENANT_NOT_FOUND | see [error catalogue](../errors.md) |
| 404 | NOT_FOUND | see [error catalogue](../errors.md) |
| 409 | STATE_CONFLICT | see [error catalogue](../errors.md) |
| 403 | TENANT_MISMATCH | see [error catalogue](../errors.md) |

---

### GET /api/v1/kitchen/tickets

Read open kitchen items grouped by station.

| Property | Value |
|---|---|
| Auth | Kitchen |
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
