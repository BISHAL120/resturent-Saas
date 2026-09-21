# `/api/loyalty/accounts/:customerId` — API Reference

Base path: `/api/loyalty/accounts/:customerId`
Folder: `app/api/loyalty/accounts/[customerId]/`

## Endpoints in this folder: 1

> Conventions, error envelope, identity headers, money, pagination → see [`app/api/README.md`](../../../../README.md).

### `GET /api/loyalty/accounts/:customerId` — Get loyalty account (auto-create)

- **Purpose:** Returns the customer's loyalty account; if none exists, **creates one with zero balance on the fly**. Idempotent and safe to call from any flow that wants to surface the balance.
- **Source file:** `app/api/loyalty/accounts/[customerId]/route.ts`
- **Identity headers:** none required
- **Query parameters:** _none_
- **Body (request):** _none_
- **Response — 200:**
  ```json
  {
    "success": true,
    "data": {
      "id": "string",
      "customerId": "string",
      "tier": "string",
      "pointsBalance": 0,
      "lifetimeEarned": 0,
      "lifetimeRedeemed": 0,
      "status": "active",
      "createdAt": "ISO8601",
      "updatedAt": "ISO8601"
    }
  }
  ```
- **Errors:**
  - `404 NOT_FOUND` — customer not found
