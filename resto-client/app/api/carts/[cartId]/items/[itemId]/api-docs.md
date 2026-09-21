# `/api/carts/:cartId/items/:itemId` — API Reference

Base path: `/api/carts/:cartId/items/:itemId`
Folder: `app/api/carts/[cartId]/items/[itemId]/`

## Endpoints in this folder: 2

> Conventions, error envelope, identity headers, money, pagination → see [`app/api/README.md`](../../../../../README.md).

### `PATCH /api/carts/:cartId/items/:itemId` — Update a cart item

- **Purpose:** Update `quantity`, `notes`, or `specialInstructions` of a specific cart line. Setting `quantity = 0` is allowed but a UX flag for "let user remove"; the store UI commonly triggers DELETE for that intent. The path is verified by checking both `cartId` and `itemId`.
- **Source file:** `app/api/carts/[cartId]/items/[itemId]/route.ts`
- **Identity headers:** none required
- **Query parameters:** _none_
- **Body (request)** — all fields optional:
  ```json
  {
    "quantity": "integer (0..99)",
    "notes": "string|null (max 500)",
    "specialInstructions": "string|null (max 500)"
  }
  ```
- **Response — 200:**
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
      "modifiers": [{ "...": "..." }]
    }
  }
  ```
- **Errors:**
  - `400 VALIDATION_ERROR` — invalid body
  - `404 NOT_FOUND` — cart line not found in this cart

### `DELETE /api/carts/:cartId/items/:itemId` — Remove a cart item

- **Purpose:** Hard-deletes the cart line (and its modifier snapshots via cascade). Also useful after a checkout to clean residual open items.
- **Source file:** `app/api/carts/[cartId]/items/[itemId]/route.ts`
- **Identity headers:** none required
- **Query parameters:** _none_
- **Body (request):** _none_
- **Response — 204:** no content
- **Errors:**
  - `404 NOT_FOUND` — cart line not found in this cart
