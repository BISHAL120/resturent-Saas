# `/api/customers/:customerId` — API Reference

Base path: `/api/customers/:customerId`
Folder: `app/api/customers/[customerId]/`

## Endpoints in this folder: 3

> Conventions, error envelope, identity headers, money, pagination → see [`app/api/README.md`](../../../README.md).

### `GET /api/customers/:customerId` — Get customer detail (360°)

- **Purpose:** Returns the customer record **plus** the most recent 20 orders, 20 reviews, all `contacts`, `preferences`, `identityLinks`, and the `loyalty` account. Drives the customer detail page in CRM.
- **Source file:** `app/api/customers/[customerId]/route.ts`
- **Identity headers:** none required
- **Query parameters:** _none_
- **Body (request):** _none_
- **Response — 200:**
  ```json
  {
    "success": true,
    "data": {
      "id": "string",
      "displayName": "string",
      "phone": "string|null",
      "phoneVerified": false,
      "email": "string|null",
      "emailVerified": false,
      "birthday": "ISO8601|null",
      "language": "string|null",
      "consent": "object|null",
      "tags": ["string"],
      "notes": "string|null",
      "status": "active|merged|deleted",
      "createdAt": "ISO8601",
      "updatedAt": "ISO8601",
      "contacts": [{ "...": "CustomerContactDTO" }],
      "preferences": [{ "...": "CustomerPreferenceDTO" }],
      "identityLinks": [{ "...": "IdentityLinkDTO" }],
      "loyalty": { "...": "LoyaltyAccountDTO|null" },
      "orders": [
        { "id": "string", "publicReference": "ORD-XXXXXX", "status": "string", "total": 0, "placedAt": "ISO8601" }
      ],
      "reviews": [
        { "id": "string", "rating": 5, "body": "string|null", "createdAt": "ISO8601" }
      ]
    }
  }
  ```
- **Errors:**
  - `404 NOT_FOUND` — customer not found

### `PATCH /api/customers/:customerId` — Update a customer

- **Purpose:** Partial update of customer attributes, including consent state and CRM tags.
- **Source file:** `app/api/customers/[customerId]/route.ts`
- **Identity headers:** none required
- **Query parameters:** _none_
- **Body (request)** — all fields optional:
  ```json
  {
    "displayName": "string (1..200)",
    "phone": "string|null (max 40)",
    "email": "string|null (email)",
    "birthday": "ISO8601|null",
    "language": "string|null (max 20)",
    "consent": { "marketing": false },
    "tags": ["string"],
    "notes": "string|null (max 2000)",
    "status": "active|merged|deleted"
  }
  ```
- **Response — 200:** updated `CustomerDTO` (without relations; same shape as POST but no `contacts/preferences/orders/...`)
- **Errors:**
  - `400 VALIDATION_ERROR` — invalid body
  - `404 NOT_FOUND` — customer not found

### `DELETE /api/customers/:customerId` — Soft-delete a customer

- **Purpose:** Sets `deletedAt = now()`, `status = "deleted"`. Row preserved for audit/history.
- **Source file:** `app/api/customers/[customerId]/route.ts`
- **Identity headers:** none required
- **Query parameters:** _none_
- **Body (request):** _none_
- **Response — 204:** no content
- **Errors:**
  - `404 NOT_FOUND` — customer not found
