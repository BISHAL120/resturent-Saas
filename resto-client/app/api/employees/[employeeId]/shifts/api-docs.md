# `/api/employees/:employeeId/shifts` — API Reference

Base path: `/api/employees/:employeeId/shifts`
Folder: `app/api/employees/[employeeId]/shifts/`

## Endpoints in this folder: 2

> Conventions, error envelope, identity headers, money, pagination → see [`app/api/README.md`](../../../../README.md).

### `GET /api/employees/:employeeId/shifts` — List shifts

- **Purpose:** Returns shifts for the employee, ordered by `startsAt`. Optional `from`/`to` filters narrow by `startsAt` window.
- **Source file:** `app/api/employees/[employeeId]/shifts/route.ts`
- **Identity headers:** none required
- **Query parameters:**
  - `from` *(ISO datetime, optional)*
  - `to` *(ISO datetime, optional)*
- **Body (request):** _none_
- **Response — 200:**
  ```json
  {
    "success": true,
    "data": [
      {
        "id": "string",
        "branchId": "string",
        "employeeId": "string",
        "startsAt": "ISO8601",
        "endsAt": "ISO8601",
        "role": "string|null",
        "station": "string|null",
        "status": "scheduled|confirmed|in_progress|completed|cancelled|no_show",
        "notes": "string|null",
        "createdAt": "ISO8601",
        "updatedAt": "ISO8601"
      }
    ]
  }
  ```
- **Errors:**
  - `400 VALIDATION_ERROR` — invalid `from`/`to`

### `POST /api/employees/:employeeId/shifts` — Schedule a shift

- **Purpose:** Schedules a shift on a branch for this employee. Validates `endsAt > startsAt` (throws a plain Error otherwise → 500; in practice use a request validator). New shifts start as `"scheduled"`.
- **Source file:** `app/api/employees/[employeeId]/shifts/route.ts`
- **Identity headers:** none required
- **Query parameters:** _none_
- **Body (request):**
  ```json
  {
    "branchId": "string (required)",
    "startsAt": "ISO8601 (required)",
    "endsAt": "ISO8601 (required, must be > startsAt)",
    "role": "string (max 40, optional)",
    "station": "string (max 40, optional)",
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
      "employeeId": "string",
      "startsAt": "ISO8601",
      "endsAt": "ISO8601",
      "role": "string|null",
      "station": "string|null",
      "status": "scheduled",
      "createdAt": "ISO8601",
      "updatedAt": "ISO8601"
    }
  }
  ```
- **Errors:**
  - `400 VALIDATION_ERROR` — invalid body or missing branch/timestamps
  - `404 NOT_FOUND` — employee not found
  - `500 ERROR` — `endsAt <= startsAt`
