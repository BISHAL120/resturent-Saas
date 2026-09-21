# `/api/carts/:cartId/items` — API Reference

Base path: `/api/carts/:cartId/items`
Folder: `app/api/carts/[cartId]/items/`

## Endpoints in this folder: 2

> Conventions, error envelope, identity headers, money, pagination → see [`app/api/README.md`](../../../../README.md).

### `GET /api/carts/:cartId/items` — List cart items

- **Purpose:** Returns every line in the cart with their nested modifier snapshots. Items are returned in `createdAt` ascending order.
- **Source file:** `app/api/carts/[cartId]/items/route.ts`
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
        "cartId": "string",
        "menuItemId": "string",
        "name": "string",
        "unitPrice": 0,
        "quantity": 1,
        "notes": "string|null",
        "specialInstructions": "string|null",
        "createdAt": "ISO8601",
        "updatedAt": "ISO8601",
        "modifiers": [
          { "id": "string", "name": "string", "priceDelta": 0, "modifierOptionId": "string|null" }
        ]
      }
    ]
  }
  ```
- **Errors:** _none beyond standard `withApi` errors_

### `POST /api/carts/:cartId/items` — Add an item to the cart

- **Purpose:** Validates that the cart is `open` (otherwise `409`), that the menu item exists and is not sold-out or hidden (otherwise 404 or 409), then creates the cart line with `unitPrice` and `name` snapshotted from the menu row. Modifiers are nested-written.
- **Source file:** `app/api/carts/[cartId]/items/route.ts`
- **Identity headers:** none required
- **Query parameters:** _none_
- **Body (request):**
  ```json
  {
    "menuItemId": "string (required)",
    "quantity": "integer (1..99, default 1)",
    "notes": "string (max 500, optional)",
    "specialInstructions": "string (max 500, optional)",
    "modifiers": [
      {
        "modifierOptionId": "string (required)",
        "name": "string (required)",
        "priceDelta": "integer minor units (default 0)"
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
      "cartId": "string",
      "menuItemId": "string",
      "name": "string",
      "unitPrice": 0,
      "quantity": 1,
      "notes": "string|null",
      "specialInstructions": "string|null",
      "modifiers": [
        { "id": "string", "name": "string", "priceDelta": 0, "modifierOptionId": "string" }
      ]
    }
  }
  ```
- **Errors:**
  - `400 VALIDATION_ERROR` — invalid body
  - `404 NOT_FOUND` — cart or menu item not found
  - `409 CONFLICT` — cart not open, item sold out, or item not visible
