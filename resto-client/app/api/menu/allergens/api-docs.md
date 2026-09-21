# `/api/menu/allergens` — API Reference

Base path: `/api/menu/allergens`
Folder: `app/api/menu/allergens/`

## Endpoints in this folder: 2

> Conventions, error envelope, identity headers, money, pagination → see [`app/api/README.md`](../../../README.md).

### `GET /api/menu/allergens` — List allergens

- **Purpose:** Returns every allergen (gluten, dairy, nuts, shellfish, …) sorted alphabetically. Powers the allergen filter UI in the storefront and admin.
- **Source file:** `app/api/menu/allergens/route.ts`
- **Identity headers:** none required
- **Query parameters:** _none_
- **Body (request):** _none_
- **Response — 200:**
  ```json
  {
    "success": true,
    "data": [
      {
        "id": "string",
        "code": "string",
        "name": "string",
        "iconUrl": "string|null",
        "severity": "info|warning|danger",
        "createdAt": "ISO8601"
      }
    ]
  }
  ```
- **Errors:** _none beyond standard `withApi` errors_

### `POST /api/menu/allergens` — Create an allergen

- **Purpose:** Adds a new allergen catalog entry (e.g., `peanut`, `shellfish`). `code` is unique.
- **Source file:** `app/api/menu/allergens/route.ts`
- **Identity headers:** none required
- **Query parameters:** _none_
- **Body (request):**
  ```json
  {
    "code": "string (1..40)",
    "name": "string (1..80)",
    "iconUrl": "string (url, optional)",
    "severity": "info | warning | danger (default info)"
  }
  ```
- **Response — 201:**
  ```json
  {
    "success": true,
    "data": {
      "id": "string",
      "code": "string",
      "name": "string",
      "iconUrl": "string|null",
      "severity": "info",
      "createdAt": "ISO8601"
    }
  }
  ```
- **Errors:**
  - `400 VALIDATION_ERROR` — missing `code`/`name`
  - `409 CONFLICT` — `code` already exists
