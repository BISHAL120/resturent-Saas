# `/api/purchase-orders/:poId` — API Reference

Base path: `/api/purchase-orders/:poId`
Folder: `app/api/purchase-orders/[poId]/`

## Endpoints in this folder: 2

> Conventions, error envelope, identity headers, money, pagination → see [`app/api/README.md`](../../../README.md).

### `GET /api/purchase-orders/:poId` — Get a PO

- **Purpose:** Returns the PO with its lines (each including the related `ingredient`) and all associated receipts.
- **Source file:** `app/api/purchase-orders/[poId]/route.ts`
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
      "lines": [
        {
          "id": "string",
          "ingredientId": "string",
          "quantityOrdered": 0,
          "quantityReceived": 0,
          "unit": "string",
          "unitCost": 0,
          "ingredient": { "id": "string", "name": "string", "sku": "string" }
        }
      ],
      "receipts": [
        {
          "id": "string",
          "poId": "string",
          "receivedAt": "ISO8601",
          "receivedById": "string|null",
          "notes": "string|null"
        }
      ]
    }
  }
  ```
- **Errors:**
  - `404 NOT_FOUND` — PO not found

### `PATCH /api/purchase-orders/:poId` — Update PO status / dates

- **Purpose:** Used by procurement to move through the state machine (`draft → sent → partially_received → received`) or to cancel. Updates `expectedAt` / `receivedAt` / `notes` as well.
- **Source file:** `app/api/purchase-orders/[poId]/route.ts`
- **Identity headers:** none required
- **Query parameters:** _none_
- **Body (request)** — all fields optional:
  ```json
  {
    "status": "draft | sent | partially_received | received | cancelled",
    "expectedAt": "ISO8601 | null",
    "receivedAt": "ISO8601 | null",
    "notes": "string|null (max 500)"
  }
  ```
- **Response — 200:** updated `PurchaseOrderDTO` (same shape as GET, without lines/receipts)
- **Errors:**
  - `400 VALIDATION_ERROR` — invalid body
  - `404 NOT_FOUND` — PO not found
