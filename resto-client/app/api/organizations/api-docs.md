# `/api/organizations` — API Reference

Base path: `/api/organizations`
Folder: `app/api/organizations/`

## Endpoints in this folder: 2

> Conventions, error envelope, identity headers, money, pagination → see [`app/api/README.md`](../../README.md).

### `GET /api/organizations` — List organizations

- **Purpose:** Paginated list of organizations, newest first, optionally filtered by status. Used in admin tenant-picker and analytics dashboards.
- **Source file:** `app/api/organizations/route.ts`
- **Identity headers:** none required
- **Query parameters:**
  - `cursor` *(string, optional)*
  - `limit` *(integer, default 20, max 100)*
  - `status` *(enum, optional)* — `active` | `suspended`
- **Body (request):** _none_
- **Response — 200:**
  ```json
  {
    "success": true,
    "data": {
      "items": [
        {
          "id": "string",
          "name": "string",
          "slug": "string",
          "legalName": "string|null",
          "logoUrl": "string|null",
          "primaryColor": "string|null",
          "timezone": "string",
          "defaultCurrency": "string",
          "status": "active|suspended",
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

### `POST /api/organizations` — Create an organization

- **Purpose:** Creates a new tenant. Slug is restricted to lowercase alphanumerics and dashes and must be unique.
- **Source file:** `app/api/organizations/route.ts`
- **Identity headers:** none required
- **Query parameters:** _none_
- **Body (request):**
  ```json
  {
    "name": "string (1..200)",
    "slug": "string (1..80, lowercase a-z, 0-9, -)",
    "legalName": "string (max 300, optional)",
    "logoUrl": "string (url, optional)",
    "primaryColor": "string (max 20, optional)",
    "timezone": "string (max 80, default UTC)",
    "defaultCurrency": "string (3 chars, default USD)"
  }
  ```
- **Response — 201:**
  ```json
  {
    "success": true,
    "data": {
      "id": "string",
      "name": "string",
      "slug": "string",
      "legalName": "string|null",
      "logoUrl": "string|null",
      "primaryColor": "string|null",
      "timezone": "string",
      "defaultCurrency": "string",
      "status": "active",
      "createdAt": "ISO8601",
      "updatedAt": "ISO8601"
    }
  }
  ```
- **Errors:**
  - `400 VALIDATION_ERROR` — invalid body
  - `409 CONFLICT` — slug already exists
