# `/api/roles` — API Reference

Base path: `/api/roles`
Folder: `app/api/roles/`

## Endpoints in this folder: 2

> Conventions, error envelope, identity headers, money, pagination → see [`app/api/README.md`](../../README.md).

### `GET /api/roles` — List roles

- **Purpose:** Returns every role alphabetically, with the count of employees assigned. Used in role-management screens.
- **Source file:** `app/api/roles/route.ts`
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
        "name": "string",
        "description": "string|null",
        "permissions": ["string"],
        "status": "active|inactive",
        "createdAt": "ISO8601",
        "updatedAt": "ISO8601",
        "_count": { "employees": 0 }
      }
    ]
  }
  ```
- **Errors:** _none beyond standard `withApi` errors_

### `POST /api/roles` — Create a role

- **Purpose:** Creates a role with an optional list of permission strings. `name` must be unique. `permissions` defaults to `[]`.
- **Source file:** `app/api/roles/route.ts`
- **Identity headers:** none required
- **Query parameters:** _none_
- **Body (request):**
  ```json
  {
    "name": "string (1..60)",
    "description": "string (max 500, optional)",
    "permissions": ["string (max 60)"]
  }
  ```
- **Response — 201:**
  ```json
  {
    "success": true,
    "data": {
      "id": "string",
      "name": "string",
      "description": "string|null",
      "permissions": [],
      "status": "active",
      "createdAt": "ISO8601",
      "updatedAt": "ISO8601"
    }
  }
  ```
- **Errors:**
  - `400 VALIDATION_ERROR` — invalid body or missing `name`
  - `409 CONFLICT` — `name` already exists
