# `/api/invitations` — API Reference

Base path: `/api/invitations`
Folder: `app/api/invitations/`

## Endpoints in this folder: 1

> Conventions, error envelope, identity headers, money, pagination → see [`app/api/README.md`](../../README.md).

### `POST /api/invitations` — Invite a user to the active organization

- **Purpose:** Wraps Better Auth's `createInvitation` with the tenant guard. Only members with role `owner` or `admin` can send invitations. Sends an invitation email (logged to console in dev — wire Resend/Postmark in production).
- **Source file:** `app/api/invitations/route.ts`
- **Identity headers:** Better Auth session cookie required (`rmp.session_token`)
- **Query parameters:** _none_
- **Body (request):**
  ```json
  {
    "email": "string (valid email, required)",
    "role": "owner | admin | member (default: member)"
  }
  ```
- **Response — 201:**
  ```json
  {
    "success": true,
    "data": {
      "invitationId": "string",
      "organizationId": "string",
      "email": "string",
      "role": "string",
      "expiresAt": "ISO8601",
      "status": "pending"
    }
  }
  ```
- **Errors:**
  - `400 VALIDATION_ERROR` — invalid body
  - `401 UNAUTHORIZED` — no session
  - `403 FORBIDDEN` — caller is not owner/admin

### See also
- [`/api/invitations/:invitationId`](./[invitationId]/api-docs.md) — fetch / cancel
- [`/api/invitations/accept`](./accept/api-docs.md) — accept pending invitation
