# `/api/ingredients/:ingredientId/movements` — API Reference

Base path: `/api/ingredients/:ingredientId/movements`
Folder: `app/api/ingredients/[ingredientId]/movements/`

## Endpoints in this folder: 2

> Conventions, error envelope, identity headers, money, pagination → see [`app/api/README.md`](../../../../README.md).

### `GET /api/ingredients/:ingredientId/movements` — List stock movements

- **Purpose:** Returns paginated, append-only `StockMovement` entries (newest first) plus the current **balance** = `sum(quantity)` across all movements for the ingredient (in base units).
- **Source file:** `app/api/ingredients/[ingredientId]/movements/route.ts`
- **Identity headers:** none required
- **Query parameters:**
  - `cursor` *(string, optional)*
  - `limit` *(integer, default 50, max 100)*
- **Body (request):** _none_
- **Response — 200:**
  ```json
  {
    "success": true,
    "data": {
      "items": [
        {
          "id": "string",
          "ingredientId": "string",
          "type": "opening|receive|consume|waste|transfer|count_adjust|return|production|reversal",
          "quantity": 0,
          "unitCost": 0,
          "reference": "string|null",
          "reason": "string|null",
          "actorType": "system|staff|supplier|null",
          "actorId": "string|null",
          "occurredAt": "ISO8601|null",
          "createdAt": "ISO8601"
        }
      ],
      "nextCursor": "string|null",
      "balance": 0
    }
  }
  ```
- **Errors:**
  - `404 NOT_FOUND` — ingredient not found

### `POST /api/ingredients/:ingredientId/movements` — Record a stock movement

- **Purpose:** Append-only entry to the ingredient's ledger. Positive quantity = inflow (purchase, return), negative = outflow (waste, usage). After insert, the response includes the new running `balance`.
- **Source file:** `app/api/ingredients/[ingredientId]/movements/route.ts`
- **Identity headers:** none required
- **Query parameters:** _none_
- **Body (request):**
  ```json
  {
    "type": "opening | receive | consume | waste | transfer | count_adjust | return | production | reversal",
    "quantity": "number (signed, in base units)",
    "unitCost": "number (>= 0, optional)",
    "reference": "string (max 200, optional, e.g. PO number)",
    "reason": "string (max 200, optional)",
    "actorType": "system | staff | supplier (optional)",
    "actorId": "string (max 80, optional)",
    "occurredAt": "ISO8601 (optional)"
  }
  ```
- **Response — 201:**
  ```json
  {
    "success": true,
    "data": {
      "id": "string",
      "ingredientId": "string",
      "type": "opening|...",
      "quantity": 0,
      "unitCost": 0,
      "reference": "string|null",
      "reason": "string|null",
      "actorType": "system|staff|supplier|null",
      "actorId": "string|null",
      "occurredAt": "ISO8601|null",
      "createdAt": "ISO8601"
    },
    "balance": 0
  }
  ```
- **Errors:**
  - `400 VALIDATION_ERROR` — invalid body or unknown `type`
  - `404 NOT_FOUND` — ingredient not found
