# `/api/organizations/:organizationId` — API Reference

Base path: `/api/organizations/:organizationId`
Folder: `app/api/organizations/[organizationId]/`

## Endpoints in this folder: 3

> Conventions, error envelope, identity headers, money, pagination → see [`app/api/README.md`](../../../README.md).

### `GET /api/organizations/:organizationId` — Get an organization

- **Purpose:** Returns the full record of a single tenant (organization). Used in tenant-settings panels and onboarding flows.
- **Source file:** `app/api/organizations/[organizationId]/route.ts`
- **Identity headers:** none required
- **Query parameters:** _none_
- **Body (request):** _none_
- **Response — 200:**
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
      "status": "active|suspended",
      "createdAt": "ISO8601",
      "updatedAt": "ISO8601"
    }
  }
  ```
- **Errors:**
  - `404 NOT_FOUND` — organization not found

### `PATCH /api/organizations/:organizationId` — Update an organization

- **Purpose:** Partial update of any field, including branding (`logoUrl`, `primaryColor`), name, or status.
- **Source file:** `app/api/organizations/[organizationId]/route.ts`
- **Identity headers:** none required
- **Query parameters:** _none_
- **Body (request)** — all fields optional:
  ```json
  {
    "name": "string (1..200)",
    "slug": "string (1..80)",
    "legalName": "string|null (max 300)",
    "logoUrl": "string|null (url)",
    "primaryColor": "string|null (max 20)",
    "timezone": "string (max 80)",
    "defaultCurrency": "string (3 chars)",
    "status": "active|suspended"
  }
  ```
- **Response — 200:** updated `OrganizationDTO` (same shape as GET)
- **Errors:**
  - `400 VALIDATION_ERROR` — invalid body
  - `404 NOT_FOUND` — organization not found

### `DELETE /api/organizations/:organizationId` — Soft-delete an organization

- **Purpose:** Marks the organization as deleted (`deletedAt = now()`) and suspended. Row is preserved for audit.
- **Source file:** `app/api/organizations/[organizationId]/route.ts`
- **Identity headers:** none required
- **Query parameters:** _none_
- **Body (request):** _none_
- **Response — 204:** no content
- **Errors:**
  - `404 NOT_FOUND` — organization not found
