# `/api/service-requests/:requestId` — API Reference

Base path: `/api/service-requests/:requestId`
Folder: `app/api/service-requests/[requestId]/`

## Endpoints in this folder: 3

> Conventions, error envelope, identity headers, money, pagination → see [`app/api/README.md`](../../../README.md).

### `GET /api/service-requests/:requestId` — Get a service request

- **Purpose:** Returns a single service request by ID. Useful for refreshing a tile in the staff UI.
- **Source file:** `app/api/service-requests/[requestId]/route.ts`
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
      "type": "water|bill|cutlery|help|custom",
      "priority": "low|normal|high|urgent",
      "status": "new|acknowledged|in_progress|completed|cancelled",
      "notes": "string|null",
      "resolutionNotes": "string|null",
      "assignedToId": "string|null",
      "acknowledgedAt": "ISO8601|null",
      "resolvedAt": "ISO8601|null",
      "createdAt": "ISO8601",
      "updatedAt": "ISO8601"
    }
  }
  ```
- **Errors:**
  - `404 NOT_FOUND` — request not found

### `PATCH /api/service-requests/:requestId` — Update a service request

- **Purpose:** Drives the request through a small state machine:
  - `new → acknowledged | in_progress | completed | cancelled`
  - `acknowledged → in_progress | completed | cancelled`
  - `in_progress → completed | cancelled`
  - `completed | cancelled` are terminal

  Setting `status = acknowledged` writes `acknowledgedAt = now()` (only if not already set). Same for `resolvedAt` on `completed`. Other updates (`priority`, `assignedToId`, `notes`, `resolutionNotes`) are pass-through.
- **Source file:** `app/api/service-requests/[requestId]/route.ts`
- **Identity headers:** none required
- **Query parameters:** _none_
- **Body (request)** — all fields optional:
  ```json
  {
    "status": "new | acknowledged | in_progress | completed | cancelled",
    "priority": "low | normal | high | urgent",
    "assignedToId": "string|null",
    "notes": "string|null (max 500)",
    "resolutionNotes": "string|null (max 500)"
  }
  ```
- **Response — 200:** updated `ServiceRequestDTO` (same shape as GET)
- **Errors:**
  - `400 VALIDATION_ERROR` — invalid body
  - `404 NOT_FOUND` — request not found
  - `500 ERROR` — illegal transition

### `DELETE /api/service-requests/:requestId` — Cancel a service request

- **Purpose:** Soft-cancel: sets `status = "cancelled"` and `resolvedAt = now()`.
- **Source file:** `app/api/service-requests/[requestId]/route.ts`
- **Identity headers:** none required
- **Query parameters:** _none_
- **Body (request):** _none_
- **Response — 204:** no content
- **Errors:**
  - `404 NOT_FOUND` — request not found
