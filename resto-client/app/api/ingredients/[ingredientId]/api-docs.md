# `/api/ingredients/:ingredientId` — API Reference

Base path: `/api/ingredients/:ingredientId`
Folder: `app/api/ingredients/[ingredientId]/`

## Endpoints in this folder: 2

> Conventions, error envelope, identity headers, money, pagination → see [`app/api/README.md`](../../../README.md).

### `GET /api/ingredients/:ingredientId` — Get ingredient

- **Purpose:** Returns a single ingredient with a count of associated stock movements. Use alongside [`/api/ingredients/:ingredientId/movements`](./movements/api-docs.md) for the full ledger view.
- **Source file:** `app/api/ingredients/[ingredientId]/route.ts`
- **Identity headers:** none required
- **Query parameters:** _none_
- **Body (request):** _none_
- **Response — 200:**
  ```json
  {
    "success": true,
    "data": {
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
  }
  ```
- **Errors:**
  - `404 NOT_FOUND` — ingredient not found

### `PATCH /api/ingredients/:ingredientId` — Update ingredient

- **Purpose:** Update reorder points, cost, location, shelf life, or status. SKU/branch cannot be changed here (delete + recreate instead).
- **Source file:** `app/api/ingredients/[ingredientId]/route.ts`
- **Identity headers:** none required
- **Query parameters:** _none_
- **Body (request)** — all fields optional:
  ```json
  {
    "name": "string (1..120)",
    "category": "string|null (max 60)",
    "reorderLevel": "number (>= 0)",
    "reorderQty": "number (>= 0)",
    "lastCostPerBase": "number (>= 0)",
    "storageLocation": "string|null (max 120)",
    "shelfLifeDays": "integer|null (>= 0)",
    "status": "string"
  }
  ```
- **Response — 200:** updated `IngredientDTO` (same shape as GET)
- **Errors:**
  - `400 VALIDATION_ERROR` — invalid body
  - `404 NOT_FOUND` — ingredient not found
