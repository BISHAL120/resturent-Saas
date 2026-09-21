# `/api/ingredients` — API Reference

Base path: `/api/ingredients`
Folder: `app/api/ingredients/`

## Endpoints in this folder: 2

> Conventions, error envelope, identity headers, money, pagination → see [`app/api/README.md`](../../README.md).

### `GET /api/ingredients` — List ingredients

- **Purpose:** Returns all ingredients, alphabetically by name. Filter by `branchId` or `category`. Each row includes a count of related stock movements. Powers inventory dropdowns and the stock-list screen.
- **Source file:** `app/api/ingredients/route.ts`
- **Identity headers:** none required
- **Query parameters:**
  - `branchId` *(string, optional)*
  - `category` *(string, optional)*
- **Body (request):** _none_
- **Response — 200:**
  ```json
  {
    "success": true,
    "data": [
      {
        "id": "string",
        "branchId": "string",
        "sku": "string",
        "name": "string",
        "category": "string|null",
        "baseUnit": "string",
        "purchaseUnit": "string|null",
        "conversionFactor": 1,
        "reorderLevel": 0,
        "reorderQty": 0,
        "lastCostPerBase": 0,
        "storageLocation": "string|null",
        "shelfLifeDays": "number|null",
        "status": "active|inactive",
        "createdAt": "ISO8601",
        "updatedAt": "ISO8601",
        "_count": { "stockMovements": 0 }
      }
    ]
  }
  ```
- **Errors:**
  - `400 VALIDATION_ERROR` — invalid query

### `POST /api/ingredients` — Create an ingredient

- **Purpose:** Adds an ingredient to a branch. The SKU must be unique per branch (else 409). `conversionFactor` defaults to `1`; `status` defaults to `"active"`.
- **Source file:** `app/api/ingredients/route.ts`
- **Identity headers:** none required
- **Query parameters:** _none_
- **Body (request):**
  ```json
  {
    "branchId": "string (required)",
    "sku": "string (1..80)",
    "name": "string (1..120)",
    "category": "string (max 60, optional)",
    "baseUnit": "string (1..20, e.g. gram, ml, unit)",
    "purchaseUnit": "string (max 20, optional)",
    "conversionFactor": "number (>= 0.0001, default 1)",
    "reorderLevel": "number (>= 0, default 0)",
    "reorderQty": "number (>= 0, default 0)",
    "lastCostPerBase": "number (>= 0, default 0)",
    "storageLocation": "string (max 120, optional)",
    "shelfLifeDays": "integer (>= 0, optional)"
  }
  ```
- **Response — 201:**
  ```json
  {
    "success": true,
    "data": {
      "id": "string",
      "branchId": "string",
      "sku": "string",
      "name": "string",
      "baseUnit": "string",
      "status": "active",
      "conversionFactor": 1,
      "createdAt": "ISO8601",
      "updatedAt": "ISO8601"
    }
  }
  ```
- **Errors:**
  - `400 VALIDATION_ERROR` — invalid body
  - `404 NOT_FOUND` — branch not found
  - `409 CONFLICT` — duplicate SKU in this branch
