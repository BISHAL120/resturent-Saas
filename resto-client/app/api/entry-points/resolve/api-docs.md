# `/api/entry-points/resolve` — API Reference

Base path: `/api/entry-points/resolve`
Folder: `app/api/entry-points/resolve/`

## Endpoints in this folder: 1

> Conventions, error envelope, identity headers, money, pagination → see [`app/api/README.md`](../../../README.md).

> **Note:** The parent folder `app/api/entry-points/` has no `route.ts`. To manage tokens use [`/api/branches/:branchId/entry-points`](../../branches/[branchId]/entry-points/api-docs.md).

### `POST /api/entry-points/resolve` — Resolve a public token

- **Purpose:** The storefront's entry point. A guest scans a QR code containing a `publicToken`; this endpoint returns the branch (and optional table) it resolves to, plus pricing config needed to render the menu. Side effect: bumps the entry point's `lastSeenAt`. Does **not** create a visit — call `POST /api/visits` for that.
- **Source file:** `app/api/entry-points/resolve/route.ts`
- **Identity headers:** none required
- **Query parameters:** _none_
- **Body (request):**
  ```json
  { "publicToken": "string (4..64)" }
  ```
- **Response — 200:**
  ```json
  {
    "success": true,
    "data": {
      "entryPoint": {
        "id": "string",
        "type": "qr|nfc|short_url",
        "label": "string|null",
        "campaign": "string|null",
        "status": "active|inactive|revoked",
        "branchId": "string",
        "tableId": "string|null"
      },
      "branch": {
        "id": "string",
        "name": "string",
        "slug": "string",
        "timezone": "string",
        "currency": "string",
        "taxRateBps": 0,
        "serviceChargeBps": 0,
        "openStatus": "open|closing_soon|closed"
      },
      "table": {
        "id": "string",
        "label": "string",
        "capacity": 0,
        "tableStatus": "available|..."
      }
    }
  }
  ```
  `table` is `null` if the entry point is not tied to a table.
- **Errors:**
  - `400 VALIDATION_ERROR` — missing/invalid `publicToken`
  - `404 NOT_FOUND` — no entry point matches the token
  - `410 GONE` — entry point is revoked, inactive, or expired
