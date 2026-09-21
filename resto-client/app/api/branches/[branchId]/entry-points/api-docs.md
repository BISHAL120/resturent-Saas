# `/api/branches/:branchId/entry-points` — API Reference

Base path: `/api/branches/:branchId/entry-points`
Folder: `app/api/branches/[branchId]/entry-points/`

## Endpoints in this folder: 2

> Conventions, error envelope, identity headers, money, pagination → see [`app/api/README.md`](../../../../README.md).

### `GET /api/branches/:branchId/entry-points` — List entry points

- **Purpose:** Returns paginated QR/NFC/short_url tokens registered for a branch. Powers QR-code management pages and campaign dashboards.
- **Source file:** `app/api/branches/[branchId]/entry-points/route.ts`
- **Identity headers:** none required
- **Query parameters:**
  - `cursor` *(string, optional)* — pagination cursor
  - `limit` *(integer, default 20, max 100)*
  - `status` *(enum, optional)* — `active` | `inactive` | `revoked`
  - `tableId` *(string, optional)* — only tokens tied to a specific table
- **Body (request):** _none_
- **Response — 200:**
  ```json
  {
    "success": true,
    "data": {
      "items": [
        {
          "id": "string",
          "branchId": "string",
          "tableId": "string|null",
          "type": "qr|nfc|short_url",
          "publicToken": "string",
          "label": "string|null",
          "campaign": "string|null",
          "status": "active|inactive|revoked",
          "expiresAt": "ISO8601|null",
          "lastSeenAt": "ISO8601|null",
          "createdAt": "ISO8601"
        }
      ],
      "nextCursor": "string|null"
    }
  }
  ```
- **Errors:**
  - `400 VALIDATION_ERROR` — invalid query

### `POST /api/branches/:branchId/entry-points` — Create an entry point

- **Purpose:** Creates a new QR/NFC token for the branch, optionally bound to a table, with an optional campaign label and expiry. The server generates a cryptographically-strong `publicToken` (16-char base32).
- **Source file:** `app/api/branches/[branchId]/entry-points/route.ts`
- **Identity headers:** none required
- **Query parameters:** _none_
- **Body (request):**
  ```json
  {
    "type": "qr | nfc | short_url",
    "tableId": "string (optional)",
    "label": "string (max 120, optional)",
    "campaign": "string (max 120, optional)",
    "expiresAt": "ISO8601 (optional)"
  }
  ```
- **Response — 201:**
  ```json
  {
    "success": true,
    "data": {
      "id": "string",
      "branchId": "string",
      "tableId": "string|null",
      "type": "qr|nfc|short_url",
      "publicToken": "string",
      "label": "string|null",
      "campaign": "string|null",
      "status": "active",
      "expiresAt": "ISO8601|null",
      "lastSeenAt": null,
      "createdAt": "ISO8601"
    }
  }
  ```
- **Errors:**
  - `400 VALIDATION_ERROR` — invalid body or missing `type`
