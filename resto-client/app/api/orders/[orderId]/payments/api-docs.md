# `/api/orders/:orderId/payments` — API Reference

Base path: `/api/orders/:orderId/payments`
Folder: `app/api/orders/[orderId]/payments/`

## Endpoints in this folder: 2

> Conventions, error envelope, identity headers, money, pagination → see [`app/api/README.md`](../../../../README.md).

### `GET /api/orders/:orderId/payments` — List payments

- **Purpose:** Returns every payment recorded for the order, newest first. Each row carries its own status (pending/authorized/captured/...) and timestamps.
- **Source file:** `app/api/orders/[orderId]/payments/route.ts`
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
        "method": "cash|card_online|card_manual|wallet|comp",
        "amount": 0,
        "currency": "USD",
        "status": "pending|authorized|captured|refunded|failed|cancelled",
        "providerName": "string|null",
        "providerRef": "string|null",
        "idempotencyKey": "string|null",
        "authorizedAt": "ISO8601|null",
        "capturedAt": "ISO8601|null",
        "failedAt": "ISO8601|null",
        "createdAt": "ISO8601",
        "updatedAt": "ISO8601"
      }
    ]
  }
  ```
- **Errors:**
  - `404 NOT_FOUND` — order not found

### `POST /api/orders/:orderId/payments` — Record a payment

- **Purpose:** Captures a payment row (manual entry or webhook echo from a non-integrated provider). Idempotent on `idempotencyKey`. After insert, if any captured payment now sums to ≥ `order.total`, the order is auto-flipped to `paymentStatus: "paid"`. Partial amounts get `paymentStatus: "authorized"`.
- **Source file:** `app/api/orders/[orderId]/payments/route.ts`
- **Identity headers:** none required
- **Query parameters:** _none_
- **Body (request):**
  ```json
  {
    "method": "cash | card_online | card_manual | wallet | comp",
    "amount": "integer minor units (>= 1)",
    "currency": "string (3 chars, default USD)",
    "status": "pending | authorized | captured | refunded | failed | cancelled (default captured)",
    "providerName": "string (max 80, optional)",
    "providerRef": "string (max 200, optional)",
    "idempotencyKey": "string (8..120, optional)"
  }
  ```
- **Response — 201:**
  ```json
  {
    "success": true,
    "data": {
      "id": "string",
      "orderId": "string",
      "method": "cash|...",
      "amount": 0,
      "currency": "USD",
      "status": "captured",
      "providerName": "string|null",
      "providerRef": "string|null",
      "idempotencyKey": "string|null",
      "authorizedAt": "ISO8601|null",
      "capturedAt": "ISO8601|null",
      "failedAt": null,
      "createdAt": "ISO8601",
      "updatedAt": "ISO8601"
    }
  }
  ```
- **Errors:**
  - `400 VALIDATION_ERROR` — invalid body or non-positive `amount`
  - `404 NOT_FOUND` — order not found
