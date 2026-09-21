# `/api/visits` — API Reference

Base path: `/api/visits`
Folder: `app/api/visits/`

## Endpoints in this folder: 2

> Conventions, error envelope, identity headers, money, pagination → see [`app/api/README.md`](../../README.md).

### `POST /api/visits` — Start a new visit

- **Purpose:** Called after the storefront resolves a QR/NFC token or by a host manual-flow. Creates a `Visit` record (anonymous visitor → branch context), touches the visitor's `lastSeenAt`, and bumps the entry point's `lastSeenAt`. Audit-logged.
- **Source file:** `app/api/visits/route.ts`
- **Identity headers:** none required
- **Query parameters:** _none_
- **Body (request):**
  ```json
  {
    "visitorId": "string (required)",
    "branchId": "string (required)",
    "entryPointId": "string (optional)",
    "channel": "qr | nfc | direct | social | search | campaign | other",
    "referrer": "string (max 500, optional)",
    "utm": { "source": "...", "medium": "...", "campaign": "..." },
    "deviceClass": "string (max 40, optional)",
    "userAgentHash": "string (max 128, optional)"
  }
  ```
- **Response — 201:**
  ```json
  {
    "success": true,
    "data": {
      "id": "string",
      "visitorId": "string",
      "branchId": "string",
      "entryPointId": "string|null",
      "tableSessionId": "string|null",
      "channel": "qr|nfc|direct|...",
      "referrer": "string|null",
      "status": "open",
      "startedAt": "ISO8601",
      "endedAt": null
    }
  }
  ```
- **Errors:**
  - `400 VALIDATION_ERROR` — missing/invalid body or channel

### `GET /api/visits` — List visits

- **Purpose:** Returns paginated visits, filtered by branch, visitor, or status. Used by analytics and CRM dashboards.
- **Source file:** `app/api/visits/route.ts`
- **Identity headers:** none required
- **Query parameters:**
  - `cursor` *(string, optional)*
  - `limit` *(integer, default 20, max 100)*
  - `branchId` *(string, optional)*
  - `visitorId` *(string, optional)*
  - `status` *(enum, optional)* — `open` | `ended` | `expired`
- **Body (request):** _none_
- **Response — 200:**
  ```json
  {
    "success": true,
    "data": {
      "items": [
        {
          "id": "string",
          "visitorId": "string",
          "branchId": "string",
          "entryPointId": "string|null",
          "tableSessionId": "string|null",
          "channel": "qr|...",
          "status": "open|ended|expired",
          "startedAt": "ISO8601",
          "endedAt": "ISO8601|null"
        }
      ],
      "nextCursor": "string|null"
    }
  }
  ```
- **Errors:**
  - `400 VALIDATION_ERROR` — invalid query
