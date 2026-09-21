# `/api/invitations/:invitationId` — API Reference

Base path: `/api/invitations/:invitationId`
Folder: `app/api/invitations/[invitationId]/`

## Endpoints in this folder: 2

> Conventions, error envelope, identity headers, money, pagination → see [`app/api/README.md`](../../../README.md).

### `GET /api/invitations/:invitationId` — Fetch invitation details

- **Purpose:** Returns an invitation by id. Used by the `/invitations/accept` page to render the org name and confirm the invitation before the user signs in.
- **Source file:** `app/api/invitations/[invitationId]/route.ts`
- **Identity headers:** none required (public lookup)
- **Query parameters:** _none_
- **Body (request):** _none_
- **Response — 200:**
  ```json
  {
    "success": true,
    "data": {
      "invitationId": "string",
      "email": "string",
      "role": "string",
      "status": "pending",
      "expiresAt": "ISO8601",
      "organization": {
        "id": "string",
        "name": "string",
        "slug": "string",
        "logoUrl": "string|null"
      }
    }
  }
  ```
- **Errors:**
  - `404 NOT_FOUND` — invitation not found
  - `400 VALIDATION_ERROR` — invitation is not pending or has expired

### `DELETE /api/invitations/:invitationId` — Cancel a pending invitation

- **Purpose:** Cancels an invitation issued by the caller's active organization. Owner/admin only.
- **Source file:** `app/api/invitations/[invitationId]/route.ts`
- **Identity headers:** Better Auth session required
- **Query parameters:** _none_
- **Body (request):** _none_
- **Response — 200:**
  ```json
  { "success": true, "data": { "invitationId": "string", "status": "canceled" } }
  ```
- **Errors:**
  - `401 UNAUTHORIZED` — no session
  - `403 FORBIDDEN` — caller is not owner/admin, or invitation belongs to a different org
  - `404 NOT_FOUND` — invitation not found

### See also
- [`/api/invitations`](./api-docs.md) — create invitation
- [`/api/invitations/accept`](../accept/api-docs.md) — accept invitation
