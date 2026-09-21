# `/api/customers` — API Reference

Base path: `/api/customers`
Folder: `app/api/customers/`

## Endpoints in this folder: 2

> Conventions, error envelope, identity headers, money, pagination → see [`app/api/README.md`](../../README.md).

### `GET /api/customers` — List customers

- **Purpose:** Paginated CRM customer list, with optional text search across `displayName`, `email`, `phone` (case-insensitive on the first two). Powers the customers admin page and merge flows.
- **Source file:** `app/api/customers/route.ts`
- **Identity headers:** none required
- **Query parameters:**
  - `cursor` *(string, optional)*
  - `limit` *(integer, default 20, max 100)*
  - `status` *(enum, optional)* — `active` | `merged` | `deleted`
  - `q` *(string, optional, 1..200)* — free-text search
- **Body (request):** _none_
- **Response — 200:**
  ```json
  {
    "success": true,
    "data": {
      "items": [
        {
          "id": "string",
          "displayName": "string",
          "phone": "string|null",
          "phoneVerified": false,
          "email": "string|null",
          "emailVerified": false,
          "birthday": "ISO8601|null",
          "language": "string|null",
          "tags": ["string"],
          "status": "active|merged|deleted",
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

### `POST /api/customers` — Create a customer

- **Purpose:** Creates a CRM customer record. Pre-checks for an existing customer with the same phone/email and returns 409 if found (de-duplication). Birthday is parsed from ISO datetime.
- **Source file:** `app/api/customers/route.ts`
- **Identity headers:** none required
- **Query parameters:** _none_
- **Body (request):**
  ```json
  {
    "displayName": "string (1..200)",
    "phone": "string (max 40, optional)",
    "email": "string (email, optional)",
    "birthday": "ISO8601 (optional)",
    "language": "string (max 20, optional)",
    "consent": { "marketing": true },
    "tags": ["string"],
    "notes": "string (max 2000, optional)"
  }
  ```
- **Response — 201:**
  ```json
  {
    "success": true,
    "data": {
      "id": "string",
      "displayName": "string",
      "phone": "string|null",
      "phoneVerified": false,
      "email": "string|null",
      "emailVerified": false,
      "birthday": "ISO8601|null",
      "language": "string|null",
      "tags": ["string"],
      "status": "active",
      "createdAt": "ISO8601",
      "updatedAt": "ISO8601"
    }
  }
  ```
- **Errors:**
  - `400 VALIDATION_ERROR` — missing `displayName` or invalid email/datetime
  - `409 CONFLICT` — customer with that phone or email already exists
