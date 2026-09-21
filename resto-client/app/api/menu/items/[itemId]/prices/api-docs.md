# `/api/menu/items/:itemId/prices` — API Reference

Base path: `/api/menu/items/:itemId/prices`
Folder: `app/api/menu/items/[itemId]/prices/`

## Endpoints in this folder: 2

> Conventions, error envelope, identity headers, money, pagination → see [`app/api/README.md`](../../../../README.md).

### `GET /api/menu/items/:itemId/prices` — List prices

- **Purpose:** Returns all price rows for an item, newest first (`effectiveFrom` descending). Each row covers one channel plus optional validity window.
- **Source file:** `app/api/menu/items/[itemId]/prices/route.ts`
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
        "menuItemId": "string",
        "channel": "dine_in|pickup|delivery|online",
        "amount": 0,
        "currency": "USD",
        "effectiveFrom": "ISO8601",
        "effectiveTo": "ISO8601|null",
        "createdAt": "ISO8601"
      }
    ]
  }
  ```
- **Errors:** _none beyond standard `withApi` errors_

### `POST /api/menu/items/:itemId/prices` — Add a price row

- **Purpose:** Adds a new price row for a specific channel (e.g., `pickup`) or a scheduled price window. Amount is in **minor currency units** (integer).
- **Source file:** `app/api/menu/items/[itemId]/prices/route.ts`
- **Identity headers:** none required
- **Query parameters:** _none_
- **Body (request):**
  ```json
  {
    "channel": "dine_in | pickup | delivery | online (default dine_in)",
    "amount": "integer minor units (>= 0, required)",
    "currency": "string (3 chars, default USD)",
    "effectiveFrom": "ISO8601 (optional)",
    "effectiveTo": "ISO8601 (optional)"
  }
  ```
- **Response — 201:**
  ```json
  {
    "success": true,
    "data": {
      "id": "string",
      "menuItemId": "string",
      "channel": "dine_in|...",
      "amount": 0,
      "currency": "USD",
      "effectiveFrom": "ISO8601",
      "effectiveTo": "ISO8601|null",
      "createdAt": "ISO8601"
    }
  }
  ```
- **Errors:**
  - `400 VALIDATION_ERROR` — missing `amount` or invalid `currency`/`channel`
