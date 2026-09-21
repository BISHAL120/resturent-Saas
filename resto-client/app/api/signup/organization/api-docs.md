# `/api/signup/organization` — API Reference

Base path: `/api/signup/organization`
Folder: `app/api/signup/organization/`

## Endpoints in this folder: 1

> Conventions, error envelope, identity headers, money, pagination → see [`app/api/README.md`](../../../README.md).

### `POST /api/signup/organization` — Self-serve tenant onboarding

- **Purpose:** Anonymous endpoint that bootstraps a complete tenant in one transaction:
  1. Creates the Better Auth `User` (email + password).
  2. Creates the Better Auth `Organization` (id = same as app `Organization.id`).
  3. Creates the Better Auth `Member` row (role = `owner`).
  4. Creates the matching app `Organization` row.
  5. Creates the first `Branch`.
  6. Creates the first `Employee` (the owner).
  7. Opens today's `BusinessDay` so finance flows work immediately.

  On success the client should sign in via `POST /api/auth/sign-in/email`, then call `POST /api/sessions/switch-organization` with the returned `organizationId` to mark it active.
- **Source file:** `app/api/signup/organization/route.ts`
- **Identity headers:** none required (anonymous)
- **Query parameters:** _none_
- **Body (request):**
  ```json
  {
    "email": "string (required, valid email)",
    "password": "string (8..128)",
    "name": "string (1..120)",
    "organizationName": "string (1..200)",
    "organizationSlug": "string (lowercase alphanumeric + dashes, 1..80)",
    "branchName": "string (1..200)",
    "branchSlug": "string (optional, defaults to organizationSlug)",
    "timezone": "string (optional, max 80)",
    "currency": "string (3 chars, optional)",
    "baseCurrency": "string (3 chars, optional, defaults to currency)",
    "taxRateBps": "integer (0..10000, optional)",
    "serviceChargeBps": "integer (0..10000, optional)"
  }
  ```
- **Response — 201:**
  ```json
  {
    "success": true,
    "data": {
      "userId": "string",
      "organizationId": "string",
      "branchId": "string",
      "employeeId": "string"
    }
  }
  ```
- **Errors:**
  - `400 VALIDATION_ERROR` — invalid body
  - `409 CONFLICT` — email or organization slug already exists
