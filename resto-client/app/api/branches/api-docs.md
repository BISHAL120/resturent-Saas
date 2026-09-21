# `/api/branches` — API Reference

Base path: `/api/branches`
Folder: `app/api/branches/`

## Endpoints in this folder: 1

> Conventions, error envelope, identity headers, money, pagination → see [`app/api/README.md`](../../README.md).

### `GET /api/branches` — List branches

- **Purpose:** Returns every non-deleted branch, ordered alphabetically by name. Supports filtering by organization and by open status (used in admin/owner dashboards and onboarding flows).
- **Source file:** `app/api/branches/route.ts`
- **Identity headers:** none required
- **Query parameters:**
  - `organizationId` *(string, optional)* — only branches belonging to this organization
  - `openStatus` *(string, optional)* — filter by status: `open` | `closing_soon` | `closed`
- **Body (request):** _none_
- **Response — 200:**
  ```json
  {
    "success": true,
    "data": [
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
        "organization": { "id": "string", "name": "string", "slug": "string" },
        "createdAt": "ISO8601",
        "updatedAt": "ISO8601",
        "deletedAt": "ISO8601|null"
      }
    ]
  }
  ```
- **Errors:**
  - `400 VALIDATION_ERROR` — invalid query parameters
