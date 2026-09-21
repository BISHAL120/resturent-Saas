# `/api/branches/:branchId/menus` — API Reference

Base path: `/api/branches/:branchId/menus`
Folder: `app/api/branches/[branchId]/menus/`

## Endpoints in this folder: 2

> Conventions, error envelope, identity headers, money, pagination → see [`app/api/README.md`](../../../../README.md).

### `GET /api/branches/:branchId/menus` — List menus

- **Purpose:** Returns paginated menus under a branch, filtered by status (`draft|active|archived`) and ordering mode. Drives menu-management screens.
- **Source file:** `app/api/branches/[branchId]/menus/route.ts`
- **Identity headers:** none required
- **Query parameters:**
  - `cursor` *(string, optional)*
  - `limit` *(integer, default 20, max 100)*
  - `status` *(enum, optional)* — `draft` | `active` | `archived`
  - `orderingMode` *(string, optional)* — e.g. `dine_in`, `pickup`, `delivery`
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
          "locale": "en",
          "orderingMode": "dine_in|pickup|delivery|all",
          "status": "draft|active|archived",
          "isDefault": false,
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

### `POST /api/branches/:branchId/menus` — Create a menu

- **Purpose:** Creates a new menu for the branch. Locales default to `en`, ordering mode to `dine_in`. Supports `scheduleStart`/`scheduleEnd` ISO datetimes for time-boxed menus (e.g., "lunch 11–3").
- **Source file:** `app/api/branches/[branchId]/menus/route.ts`
- **Identity headers:** none required
- **Query parameters:** _none_
- **Body (request):**
  ```json
  {
    "name": "string (1..120)",
    "locale": "string (max 10, default \"en\")",
    "orderingMode": "dine_in | pickup | delivery | all (default dine_in)",
    "scheduleStart": "ISO8601 (optional)",
    "scheduleEnd": "ISO8601 (optional)",
    "isDefault": "boolean (default false)"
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
      "locale": "en",
      "orderingMode": "dine_in",
      "status": "draft",
      "isDefault": false,
      "createdAt": "ISO8601",
      "updatedAt": "ISO8601"
    }
  }
  ```
- **Errors:**
  - `400 VALIDATION_ERROR` — invalid body or missing `name`
  - `404 NOT_FOUND` — branch not found
  - `409 CONFLICT` — uniqueness violation on `(branchId, name, locale, orderingMode)`
