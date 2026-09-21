# `/api/branches/:branchId/floors` — API Reference

Base path: `/api/branches/:branchId/floors`
Folder: `app/api/branches/[branchId]/floors/`

## Endpoints in this folder: 2

> Conventions, error envelope, identity headers, money, pagination → see [`app/api/README.md`](../../../../README.md).

### `GET /api/branches/:branchId/floors` — List floors

- **Purpose:** Returns all floors under a branch, ordered by `position` then most recent. Powers the floor-plan selector in POS and admin.
- **Source file:** `app/api/branches/[branchId]/floors/route.ts`
- **Identity headers:** none required
- **Query parameters:**
  - `cursor` *(string, optional)*
  - `limit` *(integer, default 20, max 100)*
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
          "name": "string",
          "position": 0,
          "layout": "object|null",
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
  - `404 NOT_FOUND` — branch not found

### `POST /api/branches/:branchId/floors` — Create a floor

- **Purpose:** Adds a new floor (e.g., "Patio", "Mezzanine") under the branch, with optional JSON layout metadata used by the floor-plan editor.
- **Source file:** `app/api/branches/[branchId]/floors/route.ts`
- **Identity headers:** none required
- **Query parameters:** _none_
- **Body (request):**
  ```json
  {
    "name": "string (1..120)",
    "position": "integer (>= 0, default 0)",
    "layout": { "anyKey": "anyValue" }
  }
  ```
- **Response — 201:**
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
  - `400 VALIDATION_ERROR` — invalid body or missing `name`
  - `404 NOT_FOUND` — branch not found
