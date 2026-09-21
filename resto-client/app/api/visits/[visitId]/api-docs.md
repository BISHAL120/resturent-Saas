# `/api/visits/:visitId` — API Reference

Base path: `/api/visits/:visitId`
Folder: `app/api/visits/[visitId]/`

## Endpoints in this folder: 2

> Conventions, error envelope, identity headers, money, pagination → see [`app/api/README.md`](../../../README.md).

### `GET /api/visits/:visitId` — Get a visit

- **Purpose:** Returns a single visit record by ID. Used to refresh a page or recover session state.
- **Source file:** `app/api/visits/[visitId]/route.ts`
- **Identity headers:** none required
- **Query parameters:** _none_
- **Body (request):** _none_
- **Response — 200:**
  ```json
  {
    "success": true,
    "data": {
      "id": "string",
      "visitorId": "string",
      "branchId": "string",
      "entryPointId": "string|null",
      "tableSessionId": "string|null",
      "channel": "qr|...",
      "referrer": "string|null",
      "status": "open|ended|expired",
      "startedAt": "ISO8601",
      "endedAt": "ISO8601|null"
    }
  }
  ```
- **Errors:**
  - `404 NOT_FOUND` — visit not found

### `PATCH /api/visits/:visitId` — Update a visit

- **Purpose:** Mark a visit as ended/expired, set `endedAt`, or attach/detach a `tableSessionId`.
- **Source file:** `app/api/visits/[visitId]/route.ts`
- **Identity headers:** none required
- **Query parameters:** _none_
- **Body (request)** — all fields optional:
  ```json
  {
    "status": "open | ended | expired",
    "endedAt": "ISO8601",
    "tableSessionId": "string|null"
  }
  ```
- **Response — 200:** updated `VisitDTO` (same shape as GET)
- **Errors:**
  - `400 VALIDATION_ERROR` — invalid body
  - `404 NOT_FOUND` — visit not found
