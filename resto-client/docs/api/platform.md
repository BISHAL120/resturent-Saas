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
