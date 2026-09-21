# `/api/customers/:customerId/preferences` — API Reference

Base path: `/api/customers/:customerId/preferences`
Folder: `app/api/customers/[customerId]/preferences/`

## Endpoints in this folder: 2

> Conventions, error envelope, identity headers, money, pagination → see [`app/api/README.md`](../../../../README.md).

### `GET /api/customers/:customerId/preferences` — List preferences

- **Purpose:** Returns all preference rows (`key`, `value`, `source`) for the customer, sorted alphabetically by key. Used to render dietary/allergen/seating filters at order time.
- **Source file:** `app/api/customers/[customerId]/preferences/route.ts`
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
        "customerId": "string",
        "key": "string",
        "value": "string",
        "source": "customer|inferred|staff",
        "createdAt": "ISO8601"
      }
    ]
  }
  ```
- **Errors:** _none beyond standard `withApi` errors_

### `PUT /api/customers/:customerId/preferences` — Upsert one preference

- **Purpose:** Idempotent upsert on the unique `(customerId, key)` pair. If a row exists, `value` and `source` are updated; otherwise a new row is created. `source` defaults to `"customer"` (set by the guest); use `"inferred"` for system-derived, `"staff"` for manual entry by an agent.
- **Source file:** `app/api/customers/[customerId]/preferences/route.ts`
- **Identity headers:** none required
- **Query parameters:** _none_
- **Body (request):**
  ```json
  {
    "key": "string (1..80)",
    "value": "string (1..1000)",
    "source": "customer | inferred | staff (default customer)"
  }
  ```
- **Response — 200:**
  ```json
  {
    "success": true,
    "data": {
      "id": "string",
      "customerId": "string",
      "key": "string",
      "value": "string",
      "source": "customer|inferred|staff",
      "createdAt": "ISO8601"
    }
  }
  ```
- **Errors:**
  - `400 VALIDATION_ERROR` — invalid body or missing `key`/`value`
