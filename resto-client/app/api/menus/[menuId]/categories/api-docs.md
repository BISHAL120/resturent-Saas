# `/api/menus/:menuId/categories` — API Reference

Base path: `/api/menus/:menuId/categories`
Folder: `app/api/menus/[menuId]/categories/`

## Endpoints in this folder: 2

> Conventions, error envelope, identity headers, money, pagination → see [`app/api/README.md`](../../../../README.md).

### `GET /api/menus/:menuId/categories` — List categories in a menu

- **Purpose:** Returns the paginated list of categories belonging to a menu, ordered by `position` then alphabetically by name. Drives the storefront menu UI.
- **Source file:** `app/api/menus/[menuId]/categories/route.ts`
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
          "menuId": "string",
          "name": "string",
          "slug": "string",
          "description": "string|null",
          "imageUrl": "string|null",
          "position": 0,
          "visibility": "visible|hidden|scheduled",
          "parentId": "string|null",
          "createdAt": "ISO8601",
          "updatedAt": "ISO8601"
        }
      ],
      "nextCursor": "string|null"
    }
  }
  ```
- **Errors:**
  - `404 NOT_FOUND` — menu not found

### `POST /api/menus/:menuId/categories` — Create a category

- **Purpose:** Creates a new category under this menu. Supports schedule-window datetimes for time-boxed visibility (e.g., "lunch 11–3").
- **Source file:** `app/api/menus/[menuId]/categories/route.ts`
- **Identity headers:** none required
- **Query parameters:** _none_
- **Body (request):**
  ```json
  {
    "name": "string (1..120)",
    "slug": "string (1..80, lowercase a-z, 0-9, -)",
    "description": "string (max 500, optional)",
    "imageUrl": "string (url, optional)",
    "position": "integer (>=0, default 0)",
    "parentId": "string (optional)",
    "visibility": "visible | hidden | scheduled (default visible)",
    "scheduleStart": "ISO8601 (optional)",
    "scheduleEnd": "ISO8601 (optional)"
  }
  ```
- **Response — 201:**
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
      "visibility": "visible",
      "parentId": "string|null",
      "createdAt": "ISO8601",
      "updatedAt": "ISO8601"
    }
  }
  ```
- **Errors:**
  - `400 VALIDATION_ERROR` — invalid body or slug regex mismatch
