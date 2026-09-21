# `/api/categories/:categoryId` — API Reference

Base path: `/api/categories/:categoryId`
Folder: `app/api/categories/[categoryId]/`

## Endpoints in this folder: 3

> Conventions, error envelope, identity headers, money, pagination → see [`app/api/README.md`](../../../README.md).

> **Note:** The parent folder `app/api/categories/` has no `route.ts`. To list categories you use the menu-scoped endpoint [`/api/menus/:menuId/categories`](../menus/[menuId]/categories/api-docs.md).

### `GET /api/categories/:categoryId` — Get a category

- **Purpose:** Returns a single menu category (e.g., "Starters", "Mains"). Used by admin menu editor when editing individual rows.
- **Source file:** `app/api/categories/[categoryId]/route.ts`
- **Identity headers:** none required
- **Query parameters:** _none_
- **Body (request):** _none_
- **Response — 200:**
  ```json
  {
    "success": true,
    "data": {
      "id": "string",
      "menuId": "string",
      "name": "string",
      "slug": "string",
      "description": "string|null",
      "imageUrl": "string|null",
      "position": 0,
      "parentId": "string|null",
      "visibility": "visible|hidden|scheduled",
      "scheduleStart": "ISO8601|null",
      "scheduleEnd": "ISO8601|null",
      "createdAt": "ISO8601",
      "updatedAt": "ISO8601"
    }
  }
  ```
- **Errors:**
  - `404 NOT_FOUND` — category not found

### `PATCH /api/categories/:categoryId` — Update a category

- **Purpose:** Partial update of any category field, including schedule-window datetimes (parsed from ISO strings to `Date` server-side).
- **Source file:** `app/api/categories/[categoryId]/route.ts`
- **Identity headers:** none required
- **Query parameters:** _none_
- **Body (request)** — all fields optional:
  ```json
  {
    "name": "string (1..120)",
    "slug": "string (1..80)",
    "description": "string|null (max 500)",
    "imageUrl": "string|null (url)",
    "position": "integer (>=0)",
    "parentId": "string|null",
    "visibility": "visible|hidden|scheduled",
    "scheduleStart": "ISO8601|null",
    "scheduleEnd": "ISO8601|null"
  }
  ```
- **Response — 200:** updated `CategoryDTO` (same shape as GET)
- **Errors:**
  - `400 VALIDATION_ERROR` — invalid body
  - `404 NOT_FOUND` — category not found

### `DELETE /api/categories/:categoryId` — Hide a category

- **Purpose:** "Soft" deletion — flips `visibility` to `hidden`. Items still exist but stop surfacing in storefront. Use PATCH with `visibility: "visible"` to restore.
- **Source file:** `app/api/categories/[categoryId]/route.ts`
- **Identity headers:** none required
- **Query parameters:** _none_
- **Body (request):** _none_
- **Response — 204:** no content
- **Errors:**
  - `404 NOT_FOUND` — category not found
