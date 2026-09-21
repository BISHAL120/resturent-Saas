# `/api/checkout/price` — API Reference

Base path: `/api/checkout/price`
Folder: `app/api/checkout/price/`

## Endpoints in this folder: 1

> Conventions, error envelope, identity headers, money, pagination → see [`app/api/README.md`](../../../README.md).

### `POST /api/checkout/price` — Server-priced preview

- **Purpose:** Returns the canonical price breakdown for a cart **without** creating an order. Uses the same `priceCart` engine as `/api/checkout/submit`, so the totals shown to the guest exactly match what the order will persist. Errors if the cart is empty.
- **Source file:** `app/api/checkout/price/route.ts`
- **Identity headers:** none required
- **Query parameters:** _none_
- **Body (request):**
  ```json
  {
    "cartId": "string (required)",
    "tipMinor": "integer (>= 0, default 0)",
    "discountMinor": "integer (>= 0, default 0)"
  }
  ```
- **Response — 200:**
  ```json
  {
    "success": true,
    "data": {
      "cartId": "string",
      "pricing": {
        "subtotalMinor": 0,
        "modifierTotalMinor": 0,
        "itemTotalMinor": 0,
        "discountTotalMinor": 0,
        "taxableBaseMinor": 0,
        "taxTotalMinor": 0,
        "serviceChargeTotalMinor": 0,
        "tipTotalMinor": 0,
        "grandTotalMinor": 0,
        "currency": "USD"
      },
      "lineItems": [
        {
          "cartItemId": "string",
          "menuItemId": "string",
          "name": "string",
          "quantity": 1,
          "unitPrice": 0,
          "modifiers": [{ "id": "string", "name": "string", "priceDelta": 0 }],
          "lineSubtotal": 0
        }
      ],
      "branch": {
        "id": "string",
        "name": "string",
        "currency": "USD",
        "taxRateBps": 0,
        "serviceChargeBps": 0
      }
    }
  }
  ```
- **Errors:**
  - `400 VALIDATION_ERROR` — invalid body
  - `404 NOT_FOUND` — cart not found
  - `500 ERROR` — cart is empty
