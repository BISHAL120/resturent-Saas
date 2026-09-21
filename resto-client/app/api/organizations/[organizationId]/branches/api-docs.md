# `/api/organizations/:organizationId/branches` — API Reference

Base path: `/api/organizations/:organizationId/branches`
Folder: `app/api/organizations/[organizationId]/branches/`

## Endpoints in this folder: 2

> Conventions, error envelope, identity headers, money, pagination → see [`app/api/README.md`](../../../../README.md).

### `GET /api/organizations/:organizationId/branches` — List branches for an organization

- **Purpose:** Paginated branches under one tenant, filtered by status. Used in tenant dashboards to list every location.
- **Source file:** `app/api/organizations/[organizationId]/branches/route.ts`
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
          "organizationId": "string",
          "name": "string",
          "slug": "string",
          "address": "string|null",
          "city": "string|null",
          "region": "string|null",
          "country": "string|null",
          "postalCode": "string|null",
          "latitude": "number|null",
          "longitude": "number|null",
          "phone": "string|null",
          "email": "string|null",
          "timezone": "string",
          "currency": "string",
          "taxRateBps": 0,
          "serviceChargeBps": 0,
          "openStatus": "open|closing_soon|closed",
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
  - `404 NOT_FOUND` — organization not found

### `POST /api/organizations/:organizationId/branches` — Create a branch

- **Purpose:** Onboards a new physical location under the organization. Default tax/service charges are 0 bps; pass them in the body to override. Slug must match `^[a-z0-9-]+$` and is unique per organization.
- **Source file:** `app/api/organizations/[organizationId]/branches/route.ts`
- **Identity headers:** none required
- **Query parameters:** _none_
- **Body (request):**
  ```json
  {
    "name": "string (1..200)",
    "slug": "string (1..80, lowercase a-z, 0-9, -)",
    "address": "string (max 400, optional)",
    "city": "string (max 120, optional)",
    "region": "string (max 120, optional)",
    "country": "string (2 chars, optional)",
    "postalCode": "string (max 40, optional)",
    "latitude": "number (-90..90, optional)",
    "longitude": "number (-180..180, optional)",
    "phone": "string (max 40, optional)",
    "email": "string (email, optional)",
    "timezone": "string (max 80, default UTC)",
    "currency": "string (3 chars, default USD)",
    "taxRateBps": "integer (0..10000, default 0)",
    "serviceChargeBps": "integer (0..10000, default 0)"
  }
  ```
- **Response — 201:**
  ```json
  {
    "success": true,
    "data": {
      "id": "string",
      "organizationId": "string",
      "name": "string",
      "slug": "string",
      "openStatus": "open",
      "status": "active",
      "createdAt": "ISO8601",
      "updatedAt": "ISO8601"
    }
  }
  ```
- **Errors:**
  - `400 VALIDATION_ERROR` — invalid body or missing `name`/`slug`
  - `409 CONFLICT` — slug already in use by another branch in this org
