# `/api/employees` — API Reference

Base path: `/api/employees`
Folder: `app/api/employees/`

## Endpoints in this folder: 2

> Conventions, error envelope, identity headers, money, pagination → see [`app/api/README.md`](../../README.md).

### `GET /api/employees` — List employees

- **Purpose:** Returns employees (with their active+revoked roles included for context), alphabetically. Filter by `branchId` and `status`.
- **Source file:** `app/api/employees/route.ts`
- **Identity headers:** none required
- **Query parameters:**
  - `branchId` *(string, optional)*
  - `status` *(string, optional)* — `active | inactive | terminated`
- **Body (request):** _none_
- **Response — 200:**
  ```json
  {
    "success": true,
    "data": [
      {
        "id": "string",
        "branchId": "string|null",
        "employeeCode": "string",
        "displayName": "string",
        "phone": "string|null",
        "email": "string|null",
        "employmentType": "full_time|part_time|contractor",
        "startDate": "ISO8601|null",
        "endDate": "ISO8601|null",
        "status": "active|inactive|terminated",
        "skills": ["string"],
        "roles": [{ "id": "string", "roleId": "string", "branchId": "string|null", "grantedAt": "ISO8601", "revokedAt": "ISO8601|null", "role": { "...": "RoleDTO" } }],
        "createdAt": "ISO8601",
        "updatedAt": "ISO8601"
      }
    ]
  }
  ```
- **Errors:**
  - `400 VALIDATION_ERROR` — invalid query

### `POST /api/employees` — Create an employee

- **Purpose:** Onboards an employee. `employeeCode` is unique. `employmentType` defaults to `full_time`. New employees start in `active` status.
- **Source file:** `app/api/employees/route.ts`
- **Identity headers:** none required
- **Query parameters:** _none_
- **Body (request):**
  ```json
  {
    "branchId": "string (optional)",
    "employeeCode": "string (1..40)",
    "displayName": "string (1..120)",
    "phone": "string (max 40, optional)",
    "email": "string (email, optional)",
    "employmentType": "full_time | part_time | contractor (default full_time)",
    "startDate": "ISO8601 (optional)",
    "emergencyContact": "string (max 200, optional)",
    "skills": ["string (max 40)"]
  }
  ```
- **Response — 201:**
  ```json
  {
    "success": true,
    "data": {
      "id": "string",
      "employeeCode": "string",
      "displayName": "string",
      "employmentType": "full_time",
      "status": "active",
      "startDate": "ISO8601|null",
      "skills": [],
      "createdAt": "ISO8601",
      "updatedAt": "ISO8601"
    }
  }
  ```
- **Errors:**
  - `400 VALIDATION_ERROR` — invalid body
  - `409 CONFLICT` — duplicate `employeeCode` or email
