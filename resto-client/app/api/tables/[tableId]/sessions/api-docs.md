# `/api/tables/:tableId/sessions` — API Reference

Base path: `/api/tables/:tableId/sessions`
Folder: `app/api/tables/[tableId]/sessions/`

## Endpoints in this folder: 2

> Conventions, error envelope, identity headers, money, pagination → see [`app/api/README.md`](../../../../README.md).

### `GET /api/tables/:tableId/sessions` — List table sessions

- **Purpose:** Returns paginated session history for a single table, optionally filtered by status. Used in the table detail panel.
- **Source file:** `app/api/tables/[tableId]/sessions/route.ts`
- **Identity headers:** none required
- **Query parameters:**
  - `cursor` *(string, optional)*
  - `limit` *(integer, default 20, max 100)*
  - `status` *(enum, optional)* — `open` | `closed`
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
          "tableId": "string",
          "guestCount": "number|null",
          "primaryVisitorId": "string|null",
          "primaryCustomerId": "string|null",
          "openedByType": "staff|system|visitor",
          "openedAt": "ISO8601",
          "closedAt": "ISO8601|null",
          "status": "open|closed"
        }
      ],
      "nextCursor": "string|null"
    }
  }
  ```
- **Errors:**
  - `400 VALIDATION_ERROR` — invalid query

### `POST /api/tables/:tableId/sessions` — Open a new table session

- **Purpose:** Opens a session on the table, marking the table as `occupied`. **Fails with 409** if the table already has an open session (one-open-per-table invariant). Also touches `tables.tableStatus = "occupied"`.
- **Source file:** `app/api/tables/[tableId]/sessions/route.ts`
- **Identity headers:** none required
- **Query parameters:** _none_
- **Body (request):**
  ```json
  {
    "branchId": "string (required)",
    "guestCount": "integer (1..50, optional)",
    "primaryVisitorId": "string (optional)",
    "primaryCustomerId": "string (optional)",
    "openedByType": "staff | system | visitor (default staff)",
    "openedById": "string (optional)"
  }
  ```
- **Response — 201:**
  ```json
  {
    "success": true,
    "data": {
      "id": "string",
      "branchId": "string",
      "tableId": "string",
      "guestCount": "number|null",
      "primaryVisitorId": "string|null",
      "primaryCustomerId": "string|null",
      "openedByType": "staff",
      "openedAt": "ISO8601",
      "closedAt": null,
      "status": "open"
    }
  }
  ```
- **Errors:**
  - `400 VALIDATION_ERROR` — invalid body or missing `branchId`
  - `409 CONFLICT` — table already has an open session
