# `/api/carts` — API Reference

Base path: `/api/carts`
Folder: `app/api/carts/`

## Endpoints in this folder: 2

> Conventions, error envelope, identity headers, money, pagination → see [`app/api/README.md`](../../README.md).

### `GET /api/carts` — List carts

- **Purpose:** Paginated list of carts, filterable by `visitorId`, `visitId`, `branchId`, or `status`. Each row includes a `items` count. Used in admin/cart-recovery tooling.
- **Source file:** `app/api/carts/route.ts`
- **Identity headers:** none required
- **Query parameters:**
  - `cursor` *(string, optional)*
  - `limit` *(integer, default 20, max 100)*
  - `visitorId` *(string, optional)*
  - `visitId` *(string, optional)*
  - `branchId` *(string, optional)*
  - `status` *(enum, optional)* — `open` | `submitted` | `abandoned` | `expired`
- **Body (request):** _none_
- **Response — 200:**
  ```json
  {
    "success": true,
    "data": {
      "items": [
        {
          "id": "string",
          "visitorId": "string",
          "visitId": "string|null",
          "branchId": "string",
          "tableSessionId": "string|null",
          "customerId": "string|null",
          "orderingMode": "dine_in|pickup|delivery",
          "status": "open|submitted|abandoned|expired",
          "expiresAt": "ISO8601|null",
          "createdAt": "ISO8601",
          "updatedAt": "ISO8601",
          "_count": { "items": 0 }
        }
      ],
      "nextCursor": "string|null"
    }
  }
  ```
- **Errors:**
  - `400 VALIDATION_ERROR` — invalid query

### `POST /api/carts` — Create a cart

- **Purpose:** Opens a new cart scoped to a (visitor, branch, mode) tuple. Validates the referenced visitor and branch exist (returns 404 if not). `orderingMode` defaults to `dine_in`.
- **Source file:** `app/api/carts/route.ts`
- **Identity headers:** none required
- **Query parameters:** _none_
- **Body (request):**
  ```json
  {
    "visitorId": "string (required)",
    "visitId": "string (optional)",
    "branchId": "string (required)",
    "tableSessionId": "string (optional)",
    "customerId": "string (optional)",
    "orderingMode": "dine_in | pickup | delivery (default dine_in)",
    "expiresAt": "ISO8601 (optional)"
  }
  ```
- **Response — 201:**
  ```json
  {
    "success": true,
    "data": {
      "id": "string",
      "visitorId": "string",
      "visitId": "string|null",
      "branchId": "string",
      "orderingMode": "dine_in",
      "status": "open",
      "expiresAt": "ISO8601|null",
      "createdAt": "ISO8601",
      "updatedAt": "ISO8601",
      "items": []
    }
  }
  ```
- **Errors:**
  - `400 VALIDATION_ERROR` — missing required fields or invalid `orderingMode`
  - `404 NOT_FOUND` — visitor or branch not found
