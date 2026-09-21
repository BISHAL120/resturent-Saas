# `/api/carts/:cartId` — API Reference

Base path: `/api/carts/:cartId`
Folder: `app/api/carts/[cartId]/`

## Endpoints in this folder: 3

> Conventions, error envelope, identity headers, money, pagination → see [`app/api/README.md`](../../../README.md).

### `GET /api/carts/:cartId` — Get cart with totals

- **Purpose:** Returns the full cart with items + their modifier snapshots, plus computed totals in **minor currency units** (`subtotalMinor`, `modifierTotalMinor`, `itemTotalMinor`, `itemCount`). Also returns the branch's pricing config so the client can preview tax/service.
- **Source file:** `app/api/carts/[cartId]/route.ts`
- **Identity headers:** none required
- **Query parameters:** _none_
- **Body (request):** _none_
- **Response — 200:**
  ```json
  {
    "success": true,
    "data": {
      "id": "string",
      "visitorId": "string",
      "branchId": "string",
      "orderingMode": "dine_in|pickup|delivery",
      "status": "open|submitted|abandoned|expired",
      "expiresAt": "ISO8601|null",
      "createdAt": "ISO8601",
      "updatedAt": "ISO8601",
      "branch": {
        "id": "string",
        "name": "string",
        "currency": "string",
        "taxRateBps": 0,
        "serviceChargeBps": 0
      },
      "items": [
        {
          "id": "string",
          "cartId": "string",
          "menuItemId": "string",
          "name": "string",
          "unitPrice": 0,
          "quantity": 1,
          "notes": "string|null",
          "specialInstructions": "string|null",
          "modifiers": [
            { "id": "string", "name": "string", "priceDelta": 0 }
          ]
        }
      ],
      "totals": {
        "subtotalMinor": 0,
        "modifierTotalMinor": 0,
        "itemTotalMinor": 0,
        "itemCount": 0
      }
    }
  }
  ```
- **Errors:**
  - `404 NOT_FOUND` — cart not found

### `PATCH /api/carts/:cartId` — Update cart metadata

- **Purpose:** Partially update cart metadata: mode, attached customer/tableSession/visit, expiry, or status. To change line items use [`/api/carts/:cartId/items`](./items/api-docs.md).
- **Source file:** `app/api/carts/[cartId]/route.ts`
- **Identity headers:** none required
- **Query parameters:** _none_
- **Body (request)** — all fields optional:
  ```json
  {
    "orderingMode": "dine_in | pickup | delivery",
    "customerId": "string|null",
    "tableSessionId": "string|null",
    "visitId": "string|null",
    "expiresAt": "ISO8601|null",
    "status": "open | submitted | abandoned | expired"
  }
  ```
- **Response — 200:** updated `CartDTO` (without items)
- **Errors:**
  - `400 VALIDATION_ERROR` — invalid body
  - `404 NOT_FOUND` — cart not found

### `DELETE /api/carts/:cartId` — Soft-close (abandon) a cart

- **Purpose:** Sets `status = "abandoned"`. Items are preserved for analytics; the cart is no longer writable.
- **Source file:** `app/api/carts/[cartId]/route.ts`
- **Identity headers:** none required
- **Query parameters:** _none_
- **Body (request):** _none_
- **Response — 204:** no content
- **Errors:**
  - `404 NOT_FOUND` — cart not found
