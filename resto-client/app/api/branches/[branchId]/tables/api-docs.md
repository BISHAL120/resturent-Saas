# `/api/branches/:branchId/tables` — API Reference

Base path: `/api/branches/:branchId/tables`
Folder: `app/api/branches/[branchId]/tables/`

## Endpoints in this folder: 2

> Conventions, error envelope, identity headers, money, pagination → see [`app/api/README.md`](../../../../README.md).

### `GET /api/branches/:branchId/tables` — List tables

- **Purpose:** Returns all tables under a branch, optionally filtered by floor and current status. Powers floor-plan visualisations and POS table pickers.
- **Source file:** `app/api/branches/[branchId]/tables/route.ts`
- **Identity headers:** none required
- **Query parameters:**
  - `cursor` *(string, optional)*
  - `limit` *(integer, default 20, max 100)*
  - `floorId` *(string, optional)*
  - `tableStatus` *(string, optional)* — `available|reserved|seating|occupied|bill_requested|cleaning|blocked`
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
          "floorId": "string|null",
          "label": "string",
          "capacity": 2,
          "combinableGroup": "string|null",
          "accessibilityFlags": "object|null",
          "coordinates": { "x": 0, "y": 0 },
          "tableStatus": "available|...",
          "status": "string",
          "createdAt": "ISO8601",
          "updatedAt": "ISO8601"
        }
      ],
      "nextCursor": "string|null"
    }
  }
  ```
- **Errors:**
  - `400 VALIDATION_ERROR` — invalid query

### `POST /api/branches/:branchId/tables` — Create a table

- **Purpose:** Adds a new table label (e.g. "T-12") under the branch with capacity, accessibility flags, optional floor, and 2D coordinates for the floor-plan canvas. Unique on `(branchId, label)`.
- **Source file:** `app/api/branches/[branchId]/tables/route.ts`
- **Identity headers:** none required
- **Query parameters:** _none_
- **Body (request):**
  ```json
  {
    "label": "string (1..40)",
    "floorId": "string (optional)",
    "capacity": "integer (1..50, default 2)",
    "combinableGroup": "string (max 40, optional)",
    "accessibilityFlags": { "wheelchair": true },
    "coordinates": { "x": 0, "y": 0 }
  }
  ```
- **Response — 201:**
  ```json
  {
    "success": true,
    "data": {
      "id": "string",
      "branchId": "string",
      "floorId": "string|null",
      "label": "string",
      "capacity": 2,
      "combinableGroup": "string|null",
      "accessibilityFlags": "object|null",
      "coordinates": "object|null",
      "tableStatus": "available",
      "status": "string",
      "createdAt": "ISO8601",
      "updatedAt": "ISO8601"
    }
  }
  ```
- **Errors:**
  - `400 VALIDATION_ERROR` — invalid body or missing `label`
  - `404 NOT_FOUND` — branch not found
  - `409 CONFLICT` — table label already exists in this branch
