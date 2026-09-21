# `/api/purchase-orders` — API Reference

Base path: `/api/purchase-orders`
Folder: `app/api/purchase-orders/`

## Endpoints in this folder: 2

> Conventions, error envelope, identity headers, money, pagination → see [`app/api/README.md`](../../README.md).

### `GET /api/purchase-orders` — List purchase orders

- **Purpose:** Returns all purchase orders, newest first, filtered by `branchId`, `supplierId`, `status`. Each row includes a line-count. Powers procurement dashboards.
- **Source file:** `app/api/purchase-orders/route.ts`
- **Identity headers:** none required
- **Query parameters:**
  - `branchId` *(string, optional)*
  - `supplierId` *(string, optional)*
  - `status` *(string, optional)* — `draft | sent | partially_received | received | cancelled`
- **Body (request):** _none_
- **Response — 200:**
  ```json
  {
    "success": true,
    "data": [
      {
        "id": "string",
        "branchId": "string",
        "supplierId": "string",
        "poNumber": "PO-XXXXXXXX",
        "currency": "USD",
        "totalAmount": 0,
        "status": "draft|sent|partially_received|received|cancelled",
        "expectedAt": "ISO8601|null",
        "receivedAt": "ISO8601|null",
        "notes": "string|null",
        "createdAt": "ISO8601",
        "updatedAt": "ISO8601",
        "_count": { "lines": 0 }
      }
    ]
  }
  ```
- **Errors:**
  - `400 VALIDATION_ERROR` — invalid query

### `POST /api/purchase-orders` — Create a purchase order

- **Purpose:** Creates a draft PO with line items. Line totals (`quantityOrdered * unitCost`) are summed to `totalAmount`. PO number is auto-generated as `PO-<timestamp-base36>`. Status starts as `"draft"`. Branch and supplier are pre-validated (404 if either is missing).
- **Source file:** `app/api/purchase-orders/route.ts`
- **Identity headers:** none required
- **Query parameters:** _none_
- **Body (request):**
  ```json
  {
    "branchId": "string (required)",
    "supplierId": "string (required)",
    "currency": "string (3 chars, default USD)",
    "expectedAt": "ISO8601 (optional)",
    "notes": "string (max 500, optional)",
    "lines": [
      {
        "ingredientId": "string (required)",
        "quantityOrdered": "number (>= 0.0001)",
        "unit": "string (1..20)",
        "unitCost": "number (>= 0)"
      }
    ]
  }
  ```
- **Response — 201:**
  ```json
  {
    "success": true,
    "data": {
      "id": "string",
      "branchId": "string",
      "supplierId": "string",
      "poNumber": "PO-XXXXXXXX",
      "currency": "USD",
      "totalAmount": 0,
      "status": "draft",
      "expectedAt": "ISO8601|null",
      "receivedAt": null,
      "notes": "string|null",
      "createdAt": "ISO8601",
      "updatedAt": "ISO8601",
      "lines": [
        {
          "id": "string",
          "ingredientId": "string",
          "quantityOrdered": 0,
          "unit": "string",
          "unitCost": 0,
          "ingredient": { "id": "string", "name": "string" }
        }
      ]
    }
  }
  ```
- **Errors:**
  - `400 VALIDATION_ERROR` — invalid body or empty `lines`
  - `404 NOT_FOUND` — branch or supplier not found
