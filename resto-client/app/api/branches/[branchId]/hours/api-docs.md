# `/api/branches/:branchId/hours` — API Reference

Base path: `/api/branches/:branchId/hours`
Folder: `app/api/branches/[branchId]/hours/`

## Endpoints in this folder: 2

> Conventions, error envelope, identity headers, money, pagination → see [`app/api/README.md`](../../../../README.md).

### `GET /api/branches/:branchId/hours` — Get operating hours

- **Purpose:** Returns all 7 weekday rows (`dayOfWeek` 0–6, where 0 = Sunday) for the branch. Used to render "open now" indicators and the weekly schedule editor.
- **Source file:** `app/api/branches/[branchId]/hours/route.ts`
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
        "branchId": "string",
        "dayOfWeek": 0,
        "openTime": "HH:mm",
        "closeTime": "HH:mm",
        "isClosed": false,
        "createdAt": "ISO8601",
        "updatedAt": "ISO8601"
      }
    ]
  }
  ```
- **Errors:**
  - `404 NOT_FOUND` — branch not found

### `PUT /api/branches/:branchId/hours` — Replace operating hours

- **Purpose:** Atomically replaces the branch's full weekly schedule. All 7 days must be provided (length: 7). Each day's row is upserted inside one Prisma `$transaction`.
- **Source file:** `app/api/branches/[branchId]/hours/route.ts`
- **Identity headers:** none required
- **Query parameters:** _none_
- **Body (request):**
  ```json
  {
    "hours": [
      {
        "dayOfWeek": 0,
        "openTime": "11:00",
        "closeTime": "23:00",
        "isClosed": false
      }
    ]
  }
  ```
  - `hours` array MUST contain exactly 7 entries (one per day 0..6)
  - `openTime`/`closeTime` match regex `^\d{2}:\d{2}$` (HH:mm)
- **Response — 200:** array of 7 `BranchHourDTO` rows (same shape as GET)
- **Errors:**
  - `400 VALIDATION_ERROR` — array length != 7 or times don't match regex
  - `404 NOT_FOUND` — branch not found
