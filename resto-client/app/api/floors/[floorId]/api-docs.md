# `/api/floors/:floorId` — API Reference

Base path: `/api/floors/:floorId`
Folder: `app/api/floors/[floorId]/`

## Endpoints in this folder: 3

> Conventions, error envelope, identity headers, money, pagination → see [`app/api/README.md`](../../../README.md).

> **Note:** The parent folder `app/api/floors/` has no `route.ts`. To list floors for a branch, use [`GET /api/branches/:branchId/floors`](../../branches/[branchId]/floors/api-docs.md).

### `GET /api/floors/:floorId` — Get a floor

- **Purpose:** Returns a single floor record by ID, including its layout JSON (used by the floor-plan editor).
- **Source file:** `app/api/floors/[floorId]/route.ts`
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
      "name": "string",
      "position": 0,
      "layout": "object|null",
      "status": "string",
      "createdAt": "ISO8601",
      "updatedAt": "ISO8601"
    }
  }
  ```
- **Errors:**
  - `404 NOT_FOUND` — floor not found

### `PATCH /api/floors/:floorId` — Update a floor

- **Purpose:** Update floor metadata. Passing `layout: null` explicitly clears the layout JSON (`Prisma.JsonNull`); passing an object replaces it.
- **Source file:** `app/api/floors/[floorId]/route.ts`
- **Identity headers:** none required
- **Query parameters:** _none_
- **Body (request)** — all fields optional:
  ```json
  {
    "name": "string (1..120)",
    "position": "integer (>=0)",
    "layout": { "anyKey": "anyValue" } | null,
    "status": "string"
  }
  ```
- **Response — 200:** updated `FloorDTO` (same shape as GET)
- **Errors:**
  - `400 VALIDATION_ERROR` — invalid body
  - `404 NOT_FOUND` — floor not found

### `DELETE /api/floors/:floorId` — Soft-delete a floor

- **Purpose:** Sets `deletedAt = now()`. The row is preserved for audit/history.
- **Source file:** `app/api/floors/[floorId]/route.ts`
- **Identity headers:** none required
- **Query parameters:** _none_
- **Body (request):** _none_
- **Response — 204:** no content
- **Errors:**
  - `404 NOT_FOUND` — floor not found
