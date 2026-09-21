# `/api/offers/:offerId` — API Reference

Base path: `/api/offers/:offerId`
Folder: `app/api/offers/[offerId]/`

## Endpoints in this folder: 3

> Conventions, error envelope, identity headers, money, pagination → see [`app/api/README.md`](../../../README.md).

### `GET /api/offers/:offerId` — Get an offer

- **Purpose:** Returns the offer with its rules (`rules`) and a `redemptions` count. Used by offer-edit screens.
- **Source file:** `app/api/offers/[offerId]/route.ts`
- **Identity headers:** none required
- **Query parameters:** _none_
- **Body (request):** _none_
- **Response — 200:**
  ```json
  {
    "success": true,
    "data": {
      "id": "string",
      "branchId": "string",
      "code": "string|null",
      "name": "string",
      "description": "string|null",
      "type": "fixed_amount|...",
      "valueType": "amount|percent|null",
      "value": "number|null",
      "minSpend": "number|null",
      "applicableMode": "dine_in|pickup|delivery|all",
      "maxRedemptions": "number|null",
      "perCustomerLimit": "number|null",
      "perDayLimit": "number|null",
      "startsAt": "ISO8601|null",
      "endsAt": "ISO8601|null",
      "combinable": false,
      "priority": 0,
      "status": "draft|active|paused|expired",
      "rules": [{ "...": "OfferRuleDTO" }],
      "_count": { "redemptions": 0 },
      "createdAt": "ISO8601",
      "updatedAt": "ISO8601"
    }
  }
  ```
- **Errors:**
  - `404 NOT_FOUND` — offer not found

### `PATCH /api/offers/:offerId` — Update an offer

- **Purpose:** Partial update including status (active/paused/etc.), value, redemption caps, schedule window.
- **Source file:** `app/api/offers/[offerId]/route.ts`
- **Identity headers:** none required
- **Query parameters:** _none_
- **Body (request)** — all fields optional:
  ```json
  {
    "name": "string (1..120)",
    "description": "string|null (max 500)",
    "status": "draft | active | paused | expired",
    "value": "integer (>= 0) | null",
    "minSpend": "integer (>= 0) | null",
    "maxRedemptions": "integer (>= 1) | null",
    "perCustomerLimit": "integer (>= 1) | null",
    "startsAt": "ISO8601 | null",
    "endsAt": "ISO8601 | null",
    "combinable": "boolean",
    "priority": "integer (>= 0)"
  }
  ```
- **Response — 200:** updated `OfferDTO` (same shape as GET, excluding `rules` in this return)
- **Errors:**
  - `400 VALIDATION_ERROR` — invalid body
  - `404 NOT_FOUND` — offer not found

### `DELETE /api/offers/:offerId` — Soft-expire an offer

- **Purpose:** Sets `status = "expired"`. The row is preserved; existing redemptions are unaffected.
- **Source file:** `app/api/offers/[offerId]/route.ts`
- **Identity headers:** none required
- **Query parameters:** _none_
- **Body (request):** _none_
- **Response — 204:** no content
- **Errors:**
  - `404 NOT_FOUND` — offer not found
