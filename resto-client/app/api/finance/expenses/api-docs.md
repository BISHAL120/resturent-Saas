# `/api/finance/expenses` — API Reference

Base path: `/api/finance/expenses`
Folder: `app/api/finance/expenses/`

## Endpoints in this folder: 2

> Conventions, error envelope, identity headers, money, pagination → see [`app/api/README.md`](../../../README.md).

### `GET /api/finance/expenses` — List expenses

- **Purpose:** Paginated expenses (most recent first). Filter by `branchId`, `status`, or `category`.
- **Source file:** `app/api/finance/expenses/route.ts`
- **Identity headers:** none required
- **Query parameters:**
  - `cursor` *(string, optional)*
  - `limit` *(integer, default 20, max 100)*
  - `branchId` *(string, optional)*
  - `status` *(string, optional)* — `pending | approved | rejected`
  - `category` *(string, optional)*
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
          "category": "string",
          "vendor": "string|null",
          "description": "string",
          "amount": 0,
          "currency": "USD",
          "occurredAt": "ISO8601",
          "status": "pending|approved|rejected",
          "attachmentUrl": "string|null",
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

### `POST /api/finance/expenses` — Record an expense

- **Purpose:** Logs an expense in `pending` status awaiting approval. Defaults: `currency = USD`, `occurredAt = now`.
- **Source file:** `app/api/finance/expenses/route.ts`
- **Identity headers:** none required
- **Query parameters:** _none_
- **Body (request):**
  ```json
  {
    "branchId": "string (required)",
    "category": "string (1..60)",
    "vendor": "string (max 120, optional)",
    "description": "string (1..500)",
    "amount": "integer minor units (>= 0)",
    "currency": "string (3 chars, default USD)",
    "occurredAt": "ISO8601 (optional, default now)",
    "attachmentUrl": "string (url, optional)"
  }
  ```
- **Response — 201:**
  ```json
  {
    "success": true,
    "data": {
      "id": "string",
      "branchId": "string",
      "category": "string",
      "description": "string",
      "amount": 0,
      "currency": "USD",
      "occurredAt": "ISO8601",
      "status": "pending",
      "createdAt": "ISO8601",
      "updatedAt": "ISO8601"
    }
  }
  ```
- **Errors:**
  - `400 VALIDATION_ERROR` — invalid body
  - `404 NOT_FOUND` — branch not found
