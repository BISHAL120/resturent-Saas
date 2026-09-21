# `/api/offers` — API Reference

Base path: `/api/offers`
Folder: `app/api/offers/`

## Endpoints in this folder: 2

> Conventions, error envelope, identity headers, money, pagination → see [`app/api/README.md`](../../README.md).

### `GET /api/offers` — List offers

- **Purpose:** Returns offers for the org/branch, sorted by priority desc then newest, including counts of rules and redemptions. Filter by `branchId` and `status` (`draft | active | paused | expired`).
- **Source file:** `app/api/offers/route.ts`
- **Identity headers:** none required
- **Query parameters:**
  - `branchId` *(string, optional)*
  - `status` *(string, optional)*
- **Body (request):** _none_
- **Response — 200:**
  ```json
  {
    "success": true,
    "data": [
      {
        "id": "string",
        "branchId": "string",
        "code": "string|null",
        "name": "string",
        "description": "string|null",
        "type": "fixed_amount|percentage|item_reward|bundle|first_visit|birthday",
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
        "createdAt": "ISO8601",
        "updatedAt": "ISO8601",
        "_count": { "rules": 0, "redemptions": 0 }
      }
    ]
  }
  ```
- **Errors:**
  - `400 VALIDATION_ERROR` — invalid query

### `POST /api/offers` — Create an offer

- **Purpose:** Creates a campaign/promo. `code` must be unique if provided. Many optional fields default sensibly; `applicableMode` defaults to `all`, `status` to `active`. Returns 409 on duplicate `code`.
- **Source file:** `app/api/offers/route.ts`
- **Identity headers:** none required
- **Query parameters:** _none_
- **Body (request):**
  ```json
  {
    "branchId": "string (required)",
    "code": "string (max 40, optional, unique)",
    "name": "string (1..120)",
    "description": "string (max 500, optional)",
    "type": "fixed_amount | percentage | item_reward | bundle | first_visit | birthday",
    "valueType": "amount | percent (optional)",
    "value": "integer (>= 0, optional)",
    "minSpend": "integer (>= 0, optional)",
    "applicableMode": "dine_in | pickup | delivery | all (default all)",
    "maxRedemptions": "integer (>= 1, optional)",
    "perCustomerLimit": "integer (>= 1, optional)",
    "perDayLimit": "integer (>= 1, optional)",
    "startsAt": "ISO8601 (optional)",
    "endsAt": "ISO8601 (optional)",
    "combinable": "boolean (default false)",
    "priority": "integer (>= 0, default 0)",
    "status": "draft | active | paused | expired (default active)"
  }
  ```
- **Response — 201:**
  ```json
  {
    "success": true,
    "data": {
      "id": "string",
      "branchId": "string",
      "code": "string|null",
      "name": "string",
      "type": "fixed_amount|...",
      "status": "active",
      "priority": 0,
      "startsAt": "ISO8601|null",
      "endsAt": "ISO8601|null",
      "createdAt": "ISO8601",
      "updatedAt": "ISO8601"
    }
  }
  ```
- **Errors:**
  - `400 VALIDATION_ERROR` — invalid body or missing `name`/`type`
  - `404 NOT_FOUND` — branch not found
  - `409 CONFLICT` — duplicate `code`
