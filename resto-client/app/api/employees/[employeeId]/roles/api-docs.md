# `/api/employees/:employeeId/roles` — API Reference

Base path: `/api/employees/:employeeId/roles`
Folder: `app/api/employees/[employeeId]/roles/`

## Endpoints in this folder: 2

> Conventions, error envelope, identity headers, money, pagination → see [`app/api/README.md`](../../../../README.md).

### `POST /api/employees/:employeeId/roles` — Assign a role

- **Purpose:** Grants a role to the employee at either global scope or branch scope (`branchId` optional). Returns 409 on duplicate `(employee, role, branch)` scope (DB unique constraint).
- **Source file:** `app/api/employees/[employeeId]/roles/route.ts`
- **Identity headers:** none required
- **Query parameters:** _none_
- **Body (request):**
  ```json
  {
    "roleId": "string (required)",
    "branchId": "string (optional — scope role to this branch)"
  }
  ```
- **Response — 201:**
  ```json
  {
    "success": true,
    "data": {
      "id": "string",
      "employeeId": "string",
      "roleId": "string",
      "branchId": "string|null",
      "grantedAt": "ISO8601",
      "revokedAt": null,
      "role": { "id": "string", "name": "string", "permissions": ["string"] }
    }
  }
  ```
- **Errors:**
  - `400 VALIDATION_ERROR` — missing `roleId`
  - `404 NOT_FOUND` — employee or role not found
  - `409 CONFLICT` — employee already has this role at that scope

### `GET /api/employees/:employeeId/roles` — List active role assignments

- **Purpose:** Returns role assignments where `revokedAt` is null — the employee's *effective* permissions right now.
- **Source file:** `app/api/employees/[employeeId]/roles/route.ts`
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
        "employeeId": "string",
        "roleId": "string",
        "branchId": "string|null",
        "grantedAt": "ISO8601",
        "revokedAt": null,
        "role": { "id": "string", "name": "string", "permissions": ["string"] }
      }
    ]
  }
  ```
- **Errors:** _none beyond standard `withApi` errors_
