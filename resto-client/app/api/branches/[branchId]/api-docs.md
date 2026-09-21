# `/api/branches/:branchId` — API Reference

Base path: `/api/branches/:branchId`
Folder: `app/api/branches/[branchId]/`

## Endpoints in this folder: 3

> Conventions, error envelope, identity headers, money, pagination → see [`app/api/README.md`](../../../README.md).

### `GET /api/branches/:branchId` — Get a branch

- **Purpose:** Fetch a single branch record by its primary ID. Used for detail panels in admin and POS.
- **Source file:** `app/api/branches/[branchId]/route.ts`
- **Identity headers:** none required
- **Query parameters:** _none_
- **Body (request):** _none_
- **Response — 200:** full `BranchDTO`:
  ```json
  {
    "success": true,
    "data": {
      "id": "string",
      "organizationId": "string",
      "name": "string",
      "slug": "string",
      "address": "string|null",
      "city": "string|null",
      "region": "string|null",
      "country": "string|null",
      "postalCode": "string|null",
      "latitude": "number|null",
      "longitude": "number|null",
      "phone": "string|null",
      "email": "string|null",
      "timezone": "string",
      "currency": "string",
      "taxRateBps": 0,
      "serviceChargeBps": 0,
      "openStatus": "open|closing_soon|closed",
      "status": "active|suspended",
      "createdAt": "ISO8601",
      "updatedAt": "ISO8601"
    }
  }
  ```
- **Errors:**
  - `404 NOT_FOUND` — no branch with that ID

### `PATCH /api/branches/:branchId` — Update a branch

- **Purpose:** Partial update of any branch field, including pricing configuration (`taxRateBps`, `serviceChargeBps`), address, status flags. Only provided fields are updated.
- **Source file:** `app/api/branches/[branchId]/route.ts`
- **Identity headers:** none required
- **Query parameters:** _none_
- **Body (request)** — all fields optional:
  ```json
  {
    "name": "string (1..200)",
    "slug": "string (1..80)",
    "address": "string|null (max 400)",
    "city": "string|null (max 120)",
    "region": "string|null (max 120)",
    "country": "string|null (2 chars ISO)",
    "postalCode": "string|null (max 40)",
    "latitude": "number|null (-90..90)",
    "longitude": "number|null (-180..180)",
    "phone": "string|null (max 40)",
    "email": "string|null (email)",
    "timezone": "string (max 80)",
    "currency": "string (3 chars)",
    "taxRateBps": "integer (0..10000)",
    "serviceChargeBps": "integer (0..10000)",
    "openStatus": "open|closing_soon|closed",
    "status": "active|suspended"
  }
  ```
- **Response — 200:** updated `BranchDTO` (same shape as GET)
- **Errors:**
  - `400 VALIDATION_ERROR` — invalid body
  - `404 NOT_FOUND` — branch not found

### `DELETE /api/branches/:branchId` — Soft-delete a branch

- **Purpose:** Marks the branch as deleted (`deletedAt = now()`, `status = "suspended"`). The row is preserved for audit; queries filter out deleted rows by default.
- **Source file:** `app/api/branches/[branchId]/route.ts`
- **Identity headers:** none required
- **Query parameters:** _none_
- **Body (request):** _none_
- **Response — 204:** no content
- **Errors:**
  - `404 NOT_FOUND` — branch not found
