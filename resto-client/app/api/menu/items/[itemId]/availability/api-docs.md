# `/api/menu/items/:itemId/availability` — API Reference

Base path: `/api/menu/items/:itemId/availability`
Folder: `app/api/menu/items/[itemId]/availability/`

## Endpoints in this folder: 2

> Conventions, error envelope, identity headers, money, pagination → see [`app/api/README.md`](../../../../README.md).

### `GET /api/menu/items/:itemId/availability` — Get current availability

- **Purpose:** Lightweight read of the sold-out flag for the storefront.
- **Source file:** `app/api/menu/items/[itemId]/availability/route.ts`
- **Identity headers:** none required
- **Query parameters:** _none_
- **Body (request):** _none_
- **Response — 200:**
  ```json
  {
    "success": true,
    "data": {
      "itemId": "string",
      "isSoldOut": false,
      "inStock": true
    }
  }
  ```
- **Errors:**
  - `404 NOT_FOUND` — item not found

### `PUT /api/menu/items/:itemId/availability` — Toggle availability

- **Purpose:** Sets `isSoldOut = !inStock` on the item. Writes an audit-log entry (`menu.availability_toggle`). `reason` is required to be free-text on the audit row but optional in the body.
- **Source file:** `app/api/menu/items/[itemId]/availability/route.ts`
- **Identity headers:** none required (actor for audit is read from headers)
- **Query parameters:** _none_
- **Body (request):**
  ```json
  {
    "inStock": "boolean (required)",
    "reason": "string (max 200, optional, written to audit)",
    "expiresAt": "ISO8601 (optional — informational, not enforced server-side)"
  }
  ```
- **Response — 200:**
  ```json
  {
    "success": true,
    "data": {
      "itemId": "string",
      "inStock": true,
      "reason": "string|null",
      "expiresAt": "ISO8601|null",
      "isSoldOut": false
    }
  }
  ```
- **Errors:**
  - `400 VALIDATION_ERROR` — missing `inStock` boolean
  - `404 NOT_FOUND` — item not found
