# `/api/invitations/accept` — API Reference

Base path: `/api/invitations/accept`
Folder: `app/api/invitations/accept/`

## Endpoints in this folder: 1

> Conventions, error envelope, identity headers, money, pagination → see [`app/api/README.md`](../../../README.md).

### `POST /api/invitations/accept` — Accept a pending invitation

- **Purpose:** Accepts a pending invitation, creates the `Member` row, and returns the joined organization + first branch so the client can navigate to that tenant's dashboard. The caller must already be signed in (or sign in concurrently).
- **Source file:** `app/api/invitations/accept/route.ts`
- **Identity headers:** Better Auth session required
- **Query parameters:** _none_
- **Body (request):**
  ```json
  { "invitationId": "string" }
  ```
- **Response — 200:**
  ```json
  {
    "success": true,
    "data": {
      "organizationId": "string",
      "branchId": "string|null",
      "role": "owner|admin|member"
    }
  }
  ```
- **Errors:**
  - `400 VALIDATION_ERROR` — invalid body, or member row not found after accept
  - `401 UNAUTHORIZED` — caller not signed in

### See also
- [`/api/invitations`](../api-docs.md) — create invitation
- [`/api/invitations/:invitationId`](../[invitationId]/api-docs.md) — fetch / cancel
