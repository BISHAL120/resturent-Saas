# `/api/kds` — API Reference

Base path: `/api/kds`
Folder: `app/api/kds/`

## Endpoints in this folder: 1

> Conventions, error envelope, identity headers, money, pagination → see [`app/api/README.md`](../../README.md).

### `GET /api/kds` — Kitchen display queue

- **Purpose:** Returns a denormalized view of orders in flight for the kitchen-display: each order is grouped with its items and modifiers, suitable for polling by a KDS UI every few seconds. Default filter includes orders whose status is in `submitted | accepted | preparing`. Filter by `branchId` (recommended in production), `station`, or single `status`.
- **Source file:** `app/api/kds/route.ts`
- **Identity headers:** none required
- **Query parameters:**
  - `branchId` *(string, optional; recommended for production)*
  - `station` *(enum, optional)* — `kitchen | bar | grill | dessert | cold`
  - `status` *(string, optional)* — single status override (replaces the default set)
  - `limit` *(integer, default 50, max 200)*
- **Body (request):** _none_
- **Response — 200:**
  ```json
  {
    "success": true,
    "data": {
      "orders": [
        {
          "orderId": "string",
          "publicReference": "ORD-XXXXXX",
          "status": "submitted|accepted|preparing",
          "tableLabel": "string|null",
          "placedAt": "ISO8601",
          "items": [
            {
              "id": "string",
              "name": "string",
              "quantity": 1,
              "notes": "string|null",
              "station": "kitchen|bar|grill|dessert|cold",
              "status": "string",
              "modifiers": [
                { "name": "string", "priceDelta": 0 }
              ]
            }
          ]
        }
      ],
      "fetchedAt": "ISO8601"
    }
  }
  ```
- **Errors:**
  - `400 VALIDATION_ERROR` — invalid `station`/`status`/`limit`
