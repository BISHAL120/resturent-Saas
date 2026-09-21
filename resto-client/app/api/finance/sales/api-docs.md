# `/api/finance/sales` — API Reference

Base path: `/api/finance/sales`
Folder: `app/api/finance/sales/`

## Endpoints in this folder: 1

> Conventions, error envelope, identity headers, money, pagination → see [`app/api/README.md`](../../../README.md).

### `GET /api/finance/sales` — Sales summary

- **Purpose:** Aggregates orders, captured payments (broken down by method), and processed refunds for a single branch over a date window. All money values are in **minor units**. Used by finance dashboards and EOD reports.
- **Source file:** `app/api/finance/sales/route.ts`
- **Identity headers:** none required
- **Query parameters:**
  - `branchId` *(string, required)*
  - `from` *(ISO datetime, optional; default = 00:00 UTC today)*
  - `to` *(ISO datetime, optional; default = now)*
- **Body (request):** _none_
- **Response — 200:**
  ```json
  {
    "success": true,
    "data": {
      "branchId": "string",
      "from": "ISO8601",
      "to": "ISO8601",
      "orders": {
        "count": 0,
        "grossMinor": 0,
        "netMinor": 0,
        "avgMinor": 0
      },
      "payments": {
        "count": 0,
        "capturedMinor": 0,
        "methods": {
          "cash":         { "count": 0, "totalMinor": 0 },
          "card_online":  { "count": 0, "totalMinor": 0 },
          "card_manual":  { "count": 0, "totalMinor": 0 },
          "wallet":       { "count": 0, "totalMinor": 0 },
          "comp":         { "count": 0, "totalMinor": 0 }
        }
      },
      "refunds": { "count": 0, "totalMinor": 0 },
      "taxMinor": 0,
      "serviceChargeMinor": 0,
      "tipMinor": 0,
      "discountMinor": 0
    }
  }
  ```
- **Errors:**
  - `400 VALIDATION_ERROR` — invalid query (e.g., missing `branchId`)
