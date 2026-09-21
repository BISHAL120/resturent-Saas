# `/api/finance/refunds` — API Reference

Base path: `/api/finance/refunds`
Folder: `app/api/finance/refunds/`

## Endpoints in this folder: 2

> Conventions, error envelope, identity headers, money, pagination → see [`app/api/README.md`](../../../README.md).

### `GET /api/finance/refunds` — List refunds

- **Purpose:** Paginated refunds (newest first). Filter by `orderId`, `branchId` (joined), or `status`.
- **Source file:** `app/api/finance/refunds/route.ts`
- **Identity headers:** none required
- **Query parameters:**
  - `cursor` *(string, optional)*
  - `limit` *(integer, default 20, max 100)*
  - `orderId` *(string, optional)*
  - `branchId` *(string, optional)*
  - `status` *(string, optional)* — `pending | processed | failed`
- **Body (request):** _none_
- **Response — 200:**
  ```json
  {
    "success": true,
    "data": {
      "items": [
        {
          "id": "string",
          "paymentId": "string",
          "orderId": "string",
          "amount": 0,
          "reason": "string",
          "status": "pending|processed|failed",
          "processedAt": "ISO8601|null",
          "createdAt": "ISO8601"
        }
      ],
      "nextCursor": "string|null"
    }
  }
  ```
- **Errors:**
  - `400 VALIDATION_ERROR` — invalid query

### `POST /api/finance/refunds` — Issue a refund

- **Purpose:** Records a refund against a captured payment. Validations:
  1. Payment exists and is in `captured` status
  2. `paymentId` belongs to the supplied `orderId`
  3. Existing processed refunds + this amount ≤ `payment.amount`

  When `processNow = true` (default), the order's `paymentStatus` is auto-updated:
  - all funds refunded → `refunded`
  - partial → `partially_refunded`
  - else → unchanged
- **Source file:** `app/api/finance/refunds/route.ts`
- **Identity headers:** none required
- **Query parameters:** _none_
- **Body (request):**
  ```json
  {
    "paymentId": "string (required)",
    "orderId": "string (required)",
    "amount": "integer minor units (>= 1)",
    "reason": "string (1..500, required)",
    "processNow": "boolean (default true)"
  }
  ```
- **Response — 201:**
  ```json
  {
    "success": true,
    "data": {
      "id": "string",
      "paymentId": "string",
      "orderId": "string",
      "amount": 0,
      "reason": "string",
      "status": "processed|pending",
      "processedAt": "ISO8601|null",
      "createdAt": "ISO8601"
    }
  }
  ```
- **Errors:**
  - `400 VALIDATION_ERROR` — invalid body
  - `404 NOT_FOUND` — payment not found
  - `409 CONFLICT` — payment/order mismatch, payment not captured, or refund cap exceeded
