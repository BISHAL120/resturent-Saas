# `/api/suppliers/:supplierId` — API Reference

Base path: `/api/suppliers/:supplierId`
Folder: `app/api/suppliers/[supplierId]/`

## Endpoints in this folder: 2

> Conventions, error envelope, identity headers, money, pagination → see [`app/api/README.md`](../../../README.md).

### `GET /api/suppliers/:supplierId` — Get a supplier

- **Purpose:** Returns the full supplier record.
- **Source file:** `app/api/suppliers/[supplierId]/route.ts`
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
  }
  ```
- **Errors:**
  - `404 NOT_FOUND` — supplier not found

### `PATCH /api/suppliers/:supplierId` — Update a supplier

- **Purpose:** Partial update of any supplier field, including `status` (active ↔ inactive).
- **Source file:** `app/api/suppliers/[supplierId]/route.ts`
- **Identity headers:** none required
- **Query parameters:** _none_
- **Body (request)** — all fields optional:
  ```json
  {
    "name": "string (1..120)",
    "contactName": "string|null (max 120)",
    "phone": "string|null (max 40)",
    "email": "string|null (email)",
    "address": "string|null (max 500)",
    "leadTimeDays": "integer|null (>= 0)",
    "paymentTerms": "string|null (max 120)",
    "status": "string"
  }
  ```
- **Response — 200:** updated `SupplierDTO` (same shape as GET)
- **Errors:**
  - `400 VALIDATION_ERROR` — invalid body
  - `404 NOT_FOUND` — supplier not found
