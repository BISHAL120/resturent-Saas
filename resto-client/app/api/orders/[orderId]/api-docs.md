# `/api/orders/:orderId` — API Reference

Base path: `/api/orders/:orderId`
Folder: `app/api/orders/[orderId]/`

## Endpoints in this folder: 1

> Conventions, error envelope, identity headers, money, pagination → see [`app/api/README.md`](../../../README.md).

### `GET /api/orders/:orderId` — Get full order detail

- **Purpose:** Returns the order with everything inline: items + modifiers, branch summary, payments (with auth/capture timestamps), and the ordered transition history. Used by POS, KDS link-outs, and customer order tracking.
- **Source file:** `app/api/orders/[orderId]/route.ts`
- **Identity headers:** none required
- **Query parameters:** _none_
- **Body (request):** _none_
- **Response — 200:**
  ```json
  {
    "success": true,
    "data": {
      "id": "string",
      "publicReference": "ORD-XXXXXX",
      "branchId": "string",
      "visitId": "string|null",
      "customerId": "string|null",
      "cartId": "string",
      "orderingMode": "dine_in|pickup|delivery",
      "tableId": "string|null",
      "tableLabel": "string|null",
      "guestCount": "number|null",
      "notes": "string|null",
      "status": "draft|submitted|...|cancelled|rejected",
      "paymentStatus": "unpaid|pending|authorized|paid|...",
      "subtotal": 0,
      "discountTotal": 0,
      "taxTotal": 0,
      "serviceChargeTotal": 0,
      "tipTotal": 0,
      "total": 0,
      "currency": "USD",
      "placedAt": "ISO8601",
      "completedAt": "ISO8601|null",
      "cancelledAt": "ISO8601|null",
      "branch": { "id": "string", "name": "string", "currency": "USD", "taxRateBps": 0, "serviceChargeBps": 0 },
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
          "notes": "string|null",
          "status": "string",
          "station": "kitchen|...",
          "modifiers": [{ "...": "..." }]
        }
      ],
      "payments": [
        {
          "id": "string",
          "method": "cash|card_online|card_manual|wallet|comp",
          "amount": 0,
          "currency": "USD",
          "status": "pending|authorized|captured|refunded|failed|cancelled",
          "providerName": "string|null",
          "providerRef": "string|null",
          "authorizedAt": "ISO8601|null",
          "capturedAt": "ISO8601|null",
          "failedAt": "ISO8601|null",
          "createdAt": "ISO8601"
        }
      ],
      "transitions": [
        {
          "id": "string",
          "fromStatus": "string|null",
          "toStatus": "string",
          "actorType": "staff|system|customer|visitor",
          "actorId": "string|null",
          "reason": "string|null",
          "metadata": "object|null",
          "createdAt": "ISO8601"
        }
      ]
    }
  }
  ```
- **Errors:**
  - `404 NOT_FOUND` — order not found
