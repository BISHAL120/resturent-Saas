# `/api/offers/:offerId/redemptions` — API Reference

Base path: `/api/offers/:offerId/redemptions`
Folder: `app/api/offers/[offerId]/redemptions/`

## Endpoints in this folder: 2

> Conventions, error envelope, identity headers, money, pagination → see [`app/api/README.md`](../../../../README.md).

### `POST /api/offers/:offerId/redemptions` — Redeem an offer

- **Purpose:** Records a single redemption. Validates:
  1. Offer exists (404)
  2. Offer is `active` (409)
  3. Currently inside `startsAt`/`endsAt` window (409)
  4. `maxRedemptions` cap not yet reached (409)
  5. `perCustomerLimit` for the supplied `customerId` not yet reached (409)

  On success creates a redemption in `applied` status with `appliedAt = now()`.
- **Source file:** `app/api/offers/[offerId]/redemptions/route.ts`
- **Identity headers:** none required
- **Query parameters:** _none_
- **Body (request):**
  ```json
  {
    "orderId": "string (optional)",
    "customerId": "string (optional, used for per-customer cap)",
    "visitorId": "string (optional)",
    "discountAmount": "integer minor units (>= 0, required)"
  }
  ```
- **Response — 201:**
  ```json
  {
    "success": true,
    "data": {
      "id": "string",
      "offerId": "string",
      "orderId": "string|null",
      "customerId": "string|null",
      "visitorId": "string|null",
      "discountAmount": 0,
      "status": "applied",
      "appliedAt": "ISO8601",
      "createdAt": "ISO8601"
    }
  }
  ```
- **Errors:**
  - `400 VALIDATION_ERROR` — invalid body
  - `404 NOT_FOUND` — offer not found
  - `409 CONFLICT` — offer not active, expired/not-yet-started, redemption cap reached, or per-customer cap reached

### `GET /api/offers/:offerId/redemptions` — List redemptions

- **Purpose:** Lists redemption rows for an offer, newest first. Used by campaign analytics dashboards.
- **Source file:** `app/api/offers/[offerId]/redemptions/route.ts`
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
        "offerId": "string",
        "orderId": "string|null",
        "customerId": "string|null",
        "visitorId": "string|null",
        "discountAmount": 0,
        "status": "reserved|applied|released|reversed",
        "appliedAt": "ISO8601|null",
        "releasedAt": "ISO8601|null",
        "reversedAt": "ISO8601|null",
        "createdAt": "ISO8601"
      }
    ]
  }
  ```
- **Errors:** _none beyond standard `withApi` errors_
