# `/api/finance/cash-drawers` — API Reference

Base path: `/api/finance/cash-drawers`
Folder: `app/api/finance/cash-drawers/`

## Endpoints in this folder: 2

> Conventions, error envelope, identity headers, money, pagination → see [`app/api/README.md`](../../../README.md).

### `GET /api/finance/cash-drawers` — List cash drawers

- **Purpose:** Returns cash drawers newest first, filtered by `branchId` and/or `status`. Drives the drawer-history panel in finance.
- **Source file:** `app/api/finance/cash-drawers/route.ts`
- **Identity headers:** none required
- **Query parameters:**
  - `branchId` *(string, optional)*
  - `status` *(string, optional)* — `open | closed | reconciled`
- **Body (request):** _none_
- **Response — 200:**
  ```json
  {
    "success": true,
    "data": [
      {
        "id": "string",
        "branchId": "string",
        "staffId": "string|null",
        "openingFloat": 0,
        "expectedTotal": "number|null",
        "actualTotal": "number|null",
        "variance": "number|null",
        "varianceReason": "string|null",
        "status": "open|closed|reconciled",
        "openedAt": "ISO8601",
        "closedAt": "ISO8601|null",
        "createdAt": "ISO8601",
        "updatedAt": "ISO8601"
      }
    ]
  }
  ```
- **Errors:**
  - `400 VALIDATION_ERROR` — invalid query

### `POST /api/finance/cash-drawers` — Open a cash drawer

- **Purpose:** Opens a new drawer for a branch (and optional staff). Enforces **one-open-per-branch** invariant — if the branch already has an open drawer, returns 409.
- **Source file:** `app/api/finance/cash-drawers/route.ts`
- **Identity headers:** none required
- **Query parameters:** _none_
- **Body (request):**
  ```json
  {
    "branchId": "string (required)",
    "staffId": "string (optional)",
    "openingFloat": "integer minor units (>= 0)"
  }
  ```
- **Response — 201:**
  ```json
  {
    "success": true,
    "data": {
      "id": "string",
      "branchId": "string",
      "staffId": "string|null",
      "openingFloat": 0,
      "status": "open",
      "openedAt": "ISO8601",
      "closedAt": null,
      "createdAt": "ISO8601",
      "updatedAt": "ISO8601"
    }
  }
  ```
- **Errors:**
  - `400 VALIDATION_ERROR` — invalid body
  - `404 NOT_FOUND` — branch not found
  - `409 CONFLICT` — branch already has an open drawer
