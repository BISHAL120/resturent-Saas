# `/api/loyalty/ledger/:customerId` — API Reference

Base path: `/api/loyalty/ledger/:customerId`
Folder: `app/api/loyalty/ledger/[customerId]/`

## Endpoints in this folder: 2

> Conventions, error envelope, identity headers, money, pagination → see [`app/api/README.md`](../../../../README.md).

### `GET /api/loyalty/ledger/:customerId` — Get loyalty history

- **Purpose:** Returns paginated ledger entries newest first. Filter by `type` (`earn | redeem | expire | adjust | reverse`).
- **Source file:** `app/api/loyalty/ledger/[customerId]/route.ts`
- **Identity headers:** none required
- **Query parameters:**
  - `cursor` *(string, optional)*
  - `limit` *(integer, default 50, max 100)*
  - `type` *(string, optional)*
- **Body (request):** _none_
- **Response — 200:**
  ```json
  {
    "success": true,
    "data": {
      "items": [
        {
          "id": "string",
          "customerId": "string",
          "type": "earn|redeem|expire|adjust|reverse",
          "points": 0,
          "balance": 0,
          "sourceType": "string|null",
          "sourceId": "string|null",
          "reason": "string|null",
          "expiresAt": "ISO8601|null",
          "createdAt": "ISO8601"
        }
      ],
      "nextCursor": "string|null"
    }
  }
  ```
- **Errors:**
  - `404 NOT_FOUND` — customer not found

### `POST /api/loyalty/ledger/:customerId` — Append a loyalty entry (atomic)

- **Purpose:** Atomically updates the customer's loyalty account and writes an immutable ledger entry. The transaction:
  1. Loads or creates the `LoyaltyAccount`.
  2. Computes `newBalance = pointsBalance + points`. Rejects with `409` if `< 0`.
  3. Updates `pointsBalance`, and conditionally increments `lifetimeEarned` (for `earn`) or `lifetimeRedeemed` (for `redeem`).
  4. Inserts the ledger row with `balance = updated.pointsBalance` snapshot.

  Use `points > 0` for credits, `points < 0` for debits.
- **Source file:** `app/api/loyalty/ledger/[customerId]/route.ts`
- **Identity headers:** none required
- **Query parameters:** _none_
- **Body (request):**
  ```json
  {
    "type": "earn | redeem | expire | adjust | reverse",
    "points": "integer (signed; positive = credit, negative = debit)",
    "sourceType": "string (max 40, optional, e.g. \"order\")",
    "sourceId": "string (max 80, optional)",
    "reason": "string (max 200, optional)",
    "expiresAt": "ISO8601 (optional)"
  }
  ```
- **Response — 201:**
  ```json
  {
    "success": true,
    "data": {
      "id": "string",
      "customerId": "string",
      "type": "earn|...",
      "points": 0,
      "balance": 0,
      "sourceType": "string|null",
      "sourceId": "string|null",
      "reason": "string|null",
      "expiresAt": "ISO8601|null",
      "createdAt": "ISO8601"
    }
  }
  ```
- **Errors:**
  - `400 VALIDATION_ERROR` — invalid body
  - `404 NOT_FOUND` — customer not found
  - `409 CONFLICT` — insufficient points (would drive balance negative)
