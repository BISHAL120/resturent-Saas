# `/api/sessions/switch-organization` — API Reference

Base path: `/api/sessions/switch-organization`
Folder: `app/api/sessions/switch-organization/`

## Endpoints in this folder: 1

> Conventions, error envelope, identity headers, money, pagination → see [`app/api/README.md`](../../../README.md).

### `POST /api/sessions/switch-organization` — Switch the active organization

- **Purpose:** Marks a different organization as the caller's `activeOrganizationId` for the current session. After this, every `withTenant`-protected request scopes to the new org. Preflight-checked: caller must be a `Member` of the target org, and the matching app `Organization` must exist + be `active`.
- **Source file:** `app/api/sessions/switch-organization/route.ts`
- **Identity headers:** Better Auth session required
- **Query parameters:** _none_
- **Body (request):**
  ```json
  { "organizationId": "string" }
  ```
- **Response — 200:**
  ```json
  {
    "success": true,
    "data": {
      "organizationId": "string",
      "activeOrganizationId": "string"
    }
  }
  ```
- **Errors:**
  - `400 VALIDATION_ERROR` — invalid body or app-side org row missing
  - `401 UNAUTHORIZED` — no session
  - `403 FORBIDDEN` — not a member of the target org, or org is suspended
