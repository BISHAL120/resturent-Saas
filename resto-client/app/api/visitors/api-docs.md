# `/api/visitors` — API Reference

Base path: `/api/visitors`
Folder: `app/api/visitors/`

## Endpoints in this folder: 2

> Conventions, error envelope, identity headers, money, pagination → see [`app/api/README.md`](../../README.md).

### `POST /api/visitors` — Create or fetch a visitor

- **Purpose:** Idempotent on `anonymousId`. Called by the storefront on first page load (or after clearing storage) to register the device. If a visitor with that anonymousId already exists, returns it and touches `lastSeenAt`. Otherwise creates a new one and writes an audit log entry.
- **Source file:** `app/api/visitors/route.ts`
- **Identity headers:** none required
- **Query parameters:** _none_
- **Body (request):**
  ```json
  {
    "anonymousId": "string (8..64)",
    "deviceClass": "string (max 40, optional)",
    "userAgentHash": "string (max 128, optional)",
    "consentState": { "analytics": true }
  }
  ```
- **Response — 200 (existing) or 201 (created):**
  ```json
  {
    "success": true,
    "data": {
      "id": "string",
      "anonymousId": "string",
      "firstSeenAt": "ISO8601",
      "lastSeenAt": "ISO8601",
      "deviceClass": "string|null",
      "userAgentHash": "string|null",
      "consentState": "object|null",
      "status": "active"
    }
  }
  ```
- **Errors:**
  - `400 VALIDATION_ERROR` — missing or too-short `anonymousId`

### `GET /api/visitors` — List visitors

- **Purpose:** Admin-only listing of visitors, most recently seen first. Used to audit anonymous traffic.
- **Source file:** `app/api/visitors/route.ts`
- **Identity headers:** none required
- **Query parameters:**
  - `cursor` *(string, optional)*
  - `limit` *(integer, default 20, max 100)*
- **Body (request):** _none_
- **Response — 200:**
  ```json
  {
    "success": true,
    "data": {
      "items": [
        {
          "id": "string",
          "anonymousId": "string",
          "firstSeenAt": "ISO8601",
          "lastSeenAt": "ISO8601",
          "deviceClass": "string|null",
          "status": "active"
        }
      ],
      "nextCursor": "string|null"
    }
  }
  ```
- **Errors:**
  - `400 VALIDATION_ERROR` — invalid query
