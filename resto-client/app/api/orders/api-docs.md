# `/api/orders` — API Reference

Base path: `/api/orders`
Folder: `app/api/orders/`

## Endpoints in this folder: 1

> Conventions, error envelope, identity headers, money, pagination → see [`app/api/README.md`](../../README.md).

### `GET /api/orders` — List orders

- **Purpose:** Paginated list of orders, filterable by `branchId`, `visitId`, `customerId`, `tableId`, `status`, and `paymentStatus`. Each row includes item count and a small branch summary. Used by OMS, dashboards, and reports.
- **Source file:** `app/api/orders/route.ts`
- **Identity headers:** none required
- **Query parameters:**
  - `cursor` *(string, optional)*
  - `limit` *(integer, default 20, max 100)*
  - `branchId` *(string, optional)*
  - `visitId` *(string, optional)*
  - `customerId` *(string, optional)*
  - `tableId` *(string, optional)*
  - `status` *(string, optional)* — any order state
  - `paymentStatus` *(string, optional)* — `unpaid | pending | authorized | paid | partially_refunded | refunded | failed`
- **Body (request):** _none_
- **Response — 200:**
  ```json
  {
    "success": true,
    "data": {
      "items": [
        {
          "id": "string",
          "publicReference": "ORD-XXXXXX",
          "branchId": "string",
          "visitId": "string|null",
          "customerId": "string|null",
          "tableId": "string|null",
          "tableLabel": "string|null",
          "orderingMode": "dine_in|pickup|delivery",
          "status": "draft|submitted|accepted|preparing|ready|served|completed|cancelled|rejected",
          "paymentStatus": "unpaid|pending|authorized|paid|partially_refunded|refunded|failed",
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
          "createdAt": "ISO8601",
          "updatedAt": "ISO8601",
          "branch": { "id": "string", "name": "string", "currency": "USD" },
          "_count": { "items": 0 }
        }
      ],
      "nextCursor": "string|null"
    }
  }
  ```
- **Errors:**
  - `400 VALIDATION_ERROR` — invalid query
