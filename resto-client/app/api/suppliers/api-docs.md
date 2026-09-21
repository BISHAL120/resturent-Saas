# `/api/suppliers` — API Reference

Base path: `/api/suppliers`
Folder: `app/api/suppliers/`

## Endpoints in this folder: 2

> Conventions, error envelope, identity headers, money, pagination → see [`app/api/README.md`](../../README.md).

### `GET /api/suppliers` — List suppliers

- **Purpose:** Returns all suppliers alphabetically. Used in the procurement screen supplier picker.
- **Source file:** `app/api/suppliers/route.ts`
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
        "contactName": "string|null",
        "phone": "string|null",
        "email": "string|null",
        "address": "string|null",
        "leadTimeDays": "number|null",
        "paymentTerms": "string|null",
        "status": "active|inactive",
        "createdAt": "ISO8601",
        "updatedAt": "ISO8601"
      }
    ]
  }
  ```
- **Errors:** _none beyond standard `withApi` errors_

### `POST /api/suppliers` — Create a supplier

- **Purpose:** Creates a supplier record. `status` defaults to `"active"`.
- **Source file:** `app/api/suppliers/route.ts`
- **Identity headers:** none required
- **Query parameters:** _none_
- **Body (request):**
  ```json
  {
    "name": "string (1..120)",
    "contactName": "string (max 120, optional)",
    "phone": "string (max 40, optional)",
    "email": "string (email, optional)",
    "address": "string (max 500, optional)",
    "leadTimeDays": "integer (>= 0, optional)",
    "paymentTerms": "string (max 120, optional)"
  }
  ```
- **Response — 201:**
  ```json
  {
    "success": true,
    "data": {
      "id": "string",
      "name": "string",
      "status": "active",
      "createdAt": "ISO8601",
      "updatedAt": "ISO8601"
    }
  }
  ```
- **Errors:**
  - `400 VALIDATION_ERROR` — invalid body or missing `name`
