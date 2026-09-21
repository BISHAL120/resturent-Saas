# `/api/orders/:orderId/items` — API Reference

Base path: `/api/orders/:orderId/items`
Folder: `app/api/orders/[orderId]/items/`

## Endpoints in this folder: 1

> Conventions, error envelope, identity headers, money, pagination → see [`app/api/README.md`](../../../..README.md).

### `GET /api/orders/:orderId/items` — List order items

- **Purpose:** Returns the line items attached to an order with their nested modifier snapshots, ordered by `createdAt` ascending. Used by KDS drill-downs and receipt rendering when you don't want the full order envelope.
- **Source file:** `app/api/orders/[orderId]/items/route.ts`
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
        "orderId": "string",
        "menuItemId": "string",
        "name": "string",
        "quantity": 1,
        "unitPrice": 0,
        "lineSubtotal": 0,
        "lineTax": 0,
        "lineTotal": 0,
        "notes": "string|null",
        "station": "kitchen|bar|grill|dessert|cold",
        "status": "string",
        "createdAt": "ISO8601",
        "updatedAt": "ISO8601",
        "modifiers": [
          { "id": "string", "name": "string", "priceDelta": 0, "modifierOptionId": "string|null" }
        ]
      }
    ]
  }
  ```
- **Errors:**
  - `404 NOT_FOUND` — order not found
