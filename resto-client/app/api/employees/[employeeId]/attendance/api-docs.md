# `/api/employees/:employeeId/attendance` — API Reference

Base path: `/api/employees/:employeeId/attendance`
Folder: `app/api/employees/[employeeId]/attendance/`

## Endpoints in this folder: 2

> Conventions, error envelope, identity headers, money, pagination → see [`app/api/README.md`](../../../../README.md).

### `POST /api/employees/:employeeId/attendance` — Clock in / clock out

- **Purpose:** Records an `AttendanceRecord` for an employee. Single open-record invariant:
  - `action = "clock_in"` → fails with 409 if the employee is already clocked in (`clockOutAt = null`)
  - `action = "clock_out"` → fails with 409 if there's no open record

  Writes an audit-log entry (`attendance.clock_in` or `attendance.clock_out`). Method is set to `"manual"` on create; can be extended for biometric devices later.
- **Source file:** `app/api/employees/[employeeId]/attendance/route.ts`
- **Identity headers:** used for the audit entry
- **Query parameters:** _none_
- **Body (request):**
  ```json
  {
    "action": "clock_in | clock_out",
    "shiftId": "string (optional)",
    "notes": "string (max 500, optional)"
  }
  ```
- **Response — 201 (clock_in) / 200 (clock_out):**
  ```json
  {
    "success": true,
    "data": {
      "id": "string",
      "employeeId": "string",
      "shiftId": "string|null",
      "clockInAt": "ISO8601",
      "clockOutAt": "ISO8601|null",
      "method": "manual|biometric|card|...",
      "notes": "string|null",
      "createdAt": "ISO8601"
    }
  }
  ```
- **Errors:**
  - `400 VALIDATION_ERROR` — invalid body
  - `404 NOT_FOUND` — employee not found
  - `409 CONFLICT` — already clocked in / not currently clocked in

### `GET /api/employees/:employeeId/attendance` — List attendance history

- **Purpose:** Paginated attendance records for the employee, most recent first. Open records (clockOutAt null) appear at the top.
- **Source file:** `app/api/employees/[employeeId]/attendance/route.ts`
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
          "employeeId": "string",
          "shiftId": "string|null",
          "clockInAt": "ISO8601",
          "clockOutAt": "ISO8601|null",
          "method": "manual|biometric|card|...",
          "notes": "string|null",
          "createdAt": "ISO8601"
        }
      ],
      "nextCursor": "string|null"
    }
  }
  ```
- **Errors:**
  - `400 VALIDATION_ERROR` — invalid query
