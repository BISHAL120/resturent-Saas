# `/api/employees/:employeeId` — API Reference

Base path: `/api/employees/:employeeId`
Folder: `app/api/employees/[employeeId]/`

## Endpoints in this folder: 2

> Conventions, error envelope, identity headers, money, pagination → see [`app/api/README.md`](../../../README.md).

### `GET /api/employees/:employeeId` — Get employee

- **Purpose:** Returns the employee with their roles (including revoked). Use [`/api/employees/:employeeId/roles`](./roles/api-docs.md) to filter to only active.
- **Source file:** `app/api/employees/[employeeId]/route.ts`
- **Identity headers:** none required
- **Query parameters:** _none_
- **Body (request):** _none_
- **Response — 200:**
  ```json
  {
    "success": true,
    "data": {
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
      "emergencyContact": "string|null",
      "roles": [{ "...": "EmployeeRoleDTO" }],
      "createdAt": "ISO8601",
      "updatedAt": "ISO8601"
    }
  }
  ```
- **Errors:**
  - `404 NOT_FOUND` — employee not found

### `PATCH /api/employees/:employeeId` — Update employee

- **Purpose:** Partial update of any employee field including status transitions (active ↔ inactive ↔ terminated).
- **Source file:** `app/api/employees/[employeeId]/route.ts`
- **Identity headers:** none required
- **Query parameters:** _none_
- **Body (request)** — all fields optional:
  ```json
  {
    "displayName": "string (1..120)",
    "phone": "string|null (max 40)",
    "email": "string|null (email)",
    "status": "active | inactive | terminated",
    "employmentType": "full_time | part_time | contractor",
    "endDate": "ISO8601 | null",
    "skills": ["string (max 40)"]
  }
  ```
- **Response — 200:** updated employee (no roles in the response, but same shape otherwise)
- **Errors:**
  - `400 VALIDATION_ERROR` — invalid body
  - `404 NOT_FOUND` — employee not found
