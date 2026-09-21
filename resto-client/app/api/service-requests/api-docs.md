# `/api/service-requests` — API Reference

Base path: `/api/service-requests`
Folder: `app/api/service-requests/`

## Endpoints in this folder: 2

> Conventions, error envelope, identity headers, money, pagination → see [`app/api/README.md`](../../README.md).

### `GET /api/service-requests` — List service requests

- **Purpose:** Paginated list of guest service requests (water, bill, cutlery, help, custom), sorted by priority descending then creation time. Filterable by branch, table session, status, type, priority. Powers the staff floor-management screen.
- **Source file:** `app/api/service-requests/route.ts`
- **Identity headers:** none required
- **Query parameters:**
  - `cursor` *(string, optional)*
  - `limit` *(integer, default 20, max 100)*
  - `branchId` *(string, optional)*
  - `tableSessionId` *(string, optional)*
  - `status` *(string, optional)* — `new | acknowledged | in_progress | completed | cancelled`
  - `type` *(string, optional)* — `water | bill | cutlery | help | custom`
  - `priority` *(string, optional)* — `low | normal | high | urgent`
- **Body (request):** _none_
- **Response — 200:**
  ```json
  {
    "success": true,
    "data": {
      "items": [
        {
          "id": "string",
          "branchId": "string",
          "tableSessionId": "string|null",
          "orderId": "string|null",
          "visitorId": "string|null",
          "visitId": "string|null",
          "type": "water|bill|cutlery|help|custom",
          "priority": "low|normal|high|urgent",
          "status": "new|...",
          "notes": "string|null",
          "assignedToId": "string|null",
          "resolutionNotes": "string|null",
          "acknowledgedAt": "ISO8601|null",
          "resolvedAt": "ISO8601|null",
          "createdAt": "ISO8601",
          "updatedAt": "ISO8601"
        }
      ],
      "nextCursor": "string|null"
    }
  }
  ```
- **Errors:**
  - `400 VALIDATION_ERROR` — invalid query

### `POST /api/service-requests` — Create a service request

- **Purpose:** Called when the guest taps "Need water / bill / help / cutlery / custom" on the storefront. Validates the branch exists and creates the request in `new` status. `priority` defaults to `normal`.
- **Source file:** `app/api/service-requests/route.ts`
- **Identity headers:** none required
- **Query parameters:** _none_
- **Body (request):**
  ```json
  {
    "branchId": "string (required)",
    "tableSessionId": "string (optional)",
    "orderId": "string (optional)",
    "visitorId": "string (optional)",
    "visitId": "string (optional)",
    "type": "water | bill | cutlery | help | custom",
    "priority": "low | normal | high | urgent (default normal)",
    "notes": "string (max 500, optional)"
  }
  ```
- **Response — 201:**
  ```json
  {
    "success": true,
    "data": {
      "id": "string",
      "branchId": "string",
      "tableSessionId": "string|null",
      "orderId": "string|null",
      "visitorId": "string|null",
      "visitId": "string|null",
      "type": "water|...",
      "priority": "normal",
      "status": "new",
      "notes": "string|null",
      "acknowledgedAt": null,
      "resolvedAt": null,
      "createdAt": "ISO8601",
      "updatedAt": "ISO8601"
    }
  }
  ```
- **Errors:**
  - `400 VALIDATION_ERROR` — invalid body or missing `type`/`branchId`
  - `404 NOT_FOUND` — branch not found
