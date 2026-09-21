# `/api/tables/:tableId` — API Reference

Base path: `/api/tables/:tableId`
Folder: `app/api/tables/[tableId]/`

## Endpoints in this folder: 3

> Conventions, error envelope, identity headers, money, pagination → see [`app/api/README.md`](../../../README.md).

> **Note:** The parent folder `app/api/tables/` has no `route.ts`. To list tables for a branch, use [`GET /api/branches/:branchId/tables`](../../branches/[branchId]/tables/api-docs.md).

### `GET /api/tables/:tableId` — Get a table

- **Purpose:** Returns a single table with its floor assignment, capacity, coordinates, and current status.
- **Source file:** `app/api/tables/[tableId]/route.ts`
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
      "floorId": "string|null",
      "label": "string",
      "capacity": 0,
      "combinableGroup": "string|null",
      "accessibilityFlags": "object|null",
      "coordinates": { "x": 0, "y": 0 },
      "tableStatus": "available|reserved|seating|occupied|bill_requested|cleaning|blocked",
      "status": "string",
      "createdAt": "ISO8601",
      "updatedAt": "ISO8601"
    }
  }
  ```
- **Errors:**
  - `404 NOT_FOUND` — table not found

### `PATCH /api/tables/:tableId` — Update a table

- **Purpose:** Update capacity, status, floor assignment, accessibility flags, or coordinates. Passing `floorId: null` disconnects the table from its floor (`Prisma.disconnect`); passing a JSON field as `null` clears it via `Prisma.JsonNull`.
- **Source file:** `app/api/tables/[tableId]/route.ts`
- **Identity headers:** none required
- **Query parameters:** _none_
- **Body (request)** — all fields optional:
  ```json
  {
    "label": "string (1..40)",
    "floorId": "string|null",
    "capacity": "integer (1..50)",
    "combinableGroup": "string|null (max 40)",
    "accessibilityFlags": { "wheelchair": true } | null,
    "coordinates": { "x": 0, "y": 0 } | null,
    "tableStatus": "available|reserved|seating|occupied|bill_requested|cleaning|blocked",
    "status": "string"
  }
  ```
- **Response — 200:** updated `TableDTO` (same shape as GET)
- **Errors:**
  - `400 VALIDATION_ERROR` — invalid body
  - `404 NOT_FOUND` — table not found

### `DELETE /api/tables/:tableId` — Soft-delete a table

- **Purpose:** Sets `deletedAt = now()`. The row is preserved for audit/history.
- **Source file:** `app/api/tables/[tableId]/route.ts`
- **Identity headers:** none required
- **Query parameters:** _none_
- **Body (request):** _none_
- **Response — 204:** no content
- **Errors:**
  - `404 NOT_FOUND` — table not found
