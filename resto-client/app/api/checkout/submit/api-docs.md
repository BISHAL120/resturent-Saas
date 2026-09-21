# `/api/checkout/submit` — API Reference

Base path: `/api/checkout/submit`
Folder: `app/api/checkout/submit/`

## Endpoints in this folder: 1

> Conventions, error envelope, identity headers, money, pagination → see [`app/api/README.md`](../../../README.md).

### `POST /api/checkout/submit` — Create order from cart (idempotent, atomic)

- **Purpose:** Validates the cart is `open` and non-empty, snapshots lines and modifiers, then in a single Prisma `$transaction`:
  1. Creates the `Order` with computed totals (subtotal, discount, tax, service, tip, grand) using the same `priceCart` engine as `price`.
  2. Creates `OrderItem` rows + nested `OrderItemModifier` rows.
  3. Writes an `OrderTransition` (`null → submitted`).
  4. Sets the cart's `status = "submitted"`.
- **Idempotency:** if `idempotencyKey` is supplied and an order already exists for that key, returns it instead of creating a duplicate. The key is unique-indexed.
- **Source file:** `app/api/checkout/submit/route.ts`
- **Identity headers:** used for the `OrderTransition.actorId` (`employee` → `customer` → `visitor`)
- **Query parameters:** _none_
- **Body (request):**
  ```json
  {
    "cartId": "string (required)",
    "idempotencyKey": "string (8..120, optional)",
    "customerId": "string (optional)",
    "tableId": "string (optional)",
    "tableLabel": "string (max 40, optional)",
    "guestCount": "integer (1..50, optional)",
    "notes": "string (max 500, optional)"
  }
  ```
- **Response — 201:**
  ```json
  {
    "success": true,
    "data": {
      "id": "string",
      "publicReference": "ORD-XXXXXX",
      "branchId": "string",
      "visitId": "string|null",
      "tableSessionId": "string|null",
      "customerId": "string|null",
      "cartId": "string",
      "orderingMode": "dine_in|pickup|delivery",
      "tableId": "string|null",
      "tableLabel": "string|null",
      "guestCount": "number|null",
      "notes": "string|null",
      "status": "submitted",
      "paymentStatus": "unpaid",
      "subtotal": 0,
      "discountTotal": 0,
      "taxTotal": 0,
      "serviceChargeTotal": 0,
      "tipTotal": 0,
      "total": 0,
      "currency": "USD",
      "idempotencyKey": "string|null",
      "items": [
        {
          "id": "string",
          "menuItemId": "string",
          "name": "string",
          "quantity": 1,
          "unitPrice": 0,
          "lineSubtotal": 0,
          "lineTax": 0,
          "lineTotal": 0,
          "station": "kitchen",
          "modifiers": [{ "...": "..." }]
        }
      ],
      "branch": { "id": "string", "name": "string", "currency": "USD" },
      "placedAt": "ISO8601",
      "completedAt": null,
      "cancelledAt": null,
      "createdAt": "ISO8601",
      "updatedAt": "ISO8601"
    }
  }
  ```
- **Errors:**
  - `400 VALIDATION_ERROR` — invalid body
  - `404 NOT_FOUND` — cart not found
  - `409 CONFLICT` — cart not open or empty
