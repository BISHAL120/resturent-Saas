# `/api/finance/cash-drawers/:drawerId/close` — API Reference

Base path: `/api/finance/cash-drawers/:drawerId/close`
Folder: `app/api/finance/cash-drawers/[drawerId]/close/`

## Endpoints in this folder: 1

> Conventions, error envelope, identity headers, money, pagination → see [`app/api/README.md`](../../../../../README.md).

### `POST /api/finance/cash-drawers/:drawerId/close` — Close drawer with variance

- **Purpose:** Reconciles a drawer by comparing the manager's counted `actualTotal` against the system's `expectedTotal`. `expectedTotal` is computed as `openingFloat + sum(cash captured payments for the branch since openedAt)`. The difference is stored as `variance = actualTotal - expectedTotal`, with an optional reason. Drawer is flipped to `closed` and `closedAt` is set.
- **Source file:** `app/api/finance/cash-drawers/[drawerId]/close/route.ts`
- **Identity headers:** none required
- **Query parameters:** _none_
- **Body (request):**
  ```json
  {
    "actualTotal": "integer minor units (>= 0)",
    "varianceReason": "string (max 500, optional)"
  }
  ```
- **Response — 200:**
  ```json
  {
    "success": true,
    "data": {
      "id": "string",
      "branchId": "string",
      "openingFloat": 0,
      "expectedTotal": 0,
      "actualTotal": 0,
      "variance": 0,
      "varianceReason": "string|null",
      "status": "closed",
      "openedAt": "ISO8601",
      "closedAt": "ISO8601",
      "createdAt": "ISO8601",
      "updatedAt": "ISO8601"
    }
  }
  ```
- **Errors:**
  - `400 VALIDATION_ERROR` — invalid body
  - `404 NOT_FOUND` — drawer not found
  - `409 CONFLICT` — drawer is not `open`
