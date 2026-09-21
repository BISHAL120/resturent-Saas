# `/api/table-sessions/:sessionId` — API Reference

Base path: `/api/table-sessions/:sessionId`
Folder: `app/api/table-sessions/[sessionId]/`

## Endpoints in this folder: 2

> Conventions, error envelope, identity headers, money, pagination → see [`app/api/README.md`](../../../README.md).

> **Note:** The parent folder `app/api/table-sessions/` has no `route.ts`. To list sessions for a table, use [`GET /api/tables/:tableId/sessions`](../../tables/[tableId]/sessions/api-docs.md).

### `GET /api/table-sessions/:sessionId` — Get a table session

- **Purpose:** Returns a session with summary relations (orders, carts, service requests). Used to drive the session-detail drawer in POS.
- **Source file:** `app/api/table-sessions/[sessionId]/route.ts`
- **Identity headers:** none required
- **Query parameters:** _none_
- **Body (request):** _none_
- **Response — 200:**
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
      "openedByType": "staff|system|visitor",
      "openedById": "string|null",
      "openedAt": "ISO8601",
      "closedAt": "ISO8601|null",
      "status": "open|closed",
      "closeReason": "string|null",
      "orders": [
        { "id": "string", "status": "string", "total": 0, "publicReference": "string" }
      ],
      "carts": [
        { "id": "string", "status": "string" }
      ],
      "serviceRequests": [
        { "id": "string", "type": "string", "status": "string" }
      ]
    }
  }
  ```
- **Errors:**
  - `404 NOT_FOUND` — session not found

### `PATCH /api/table-sessions/:sessionId` — Update / close a table session

- **Purpose:** Edit `guestCount`, attach a `primaryVisitorId`/`primaryCustomerId`, or close the session. Closing (`{ close: { reason } }`) sets `status = closed`, `closedAt = now()`, and flips the underlying table to `tableStatus = cleaning`.
- **Source file:** `app/api/table-sessions/[sessionId]/route.ts`
- **Identity headers:** none required
- **Query parameters:** _none_
- **Body (request)** — all fields optional:
  ```json
  {
    "guestCount": "integer (1..50)",
    "primaryVisitorId": "string|null",
    "primaryCustomerId": "string|null",
    "close": {
      "reason": "string (max 200, optional)"
    }
  }
  ```
- **Response — 200:**
  ```json
  {
    "success": true,
    "data": {
      "id": "string",
      "status": "open|closed",
      "guestCount": 0,
      "primaryVisitorId": "string|null",
      "primaryCustomerId": "string|null",
      "openedByType": "staff|system|visitor",
      "openedAt": "ISO8601",
      "closedAt": "ISO8601|null",
      "closeReason": "string|null"
    }
  }
  ```
- **Errors:**
  - `400 VALIDATION_ERROR` — invalid body
  - `404 NOT_FOUND` — session not found
