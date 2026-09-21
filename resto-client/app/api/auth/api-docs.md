# `/api/auth` — API Reference

Base path: `/api/auth`
Folder: `app/api/auth/[...all]/`

## Endpoints in this folder: many (delegated)

> Conventions, error envelope, identity headers, money, pagination → see [`app/api/README.md`](../../README.md).

This folder does not define its own endpoints. It mounts a **Better Auth catch-all handler** at `app/api/auth/[...all]/route.ts` that exposes every Better Auth action under `/api/auth/*`.

### Reference: Better Auth surface

| Better Auth path | Method | Purpose |
|---|---|---|
| `/api/auth/sign-up/email` | POST | Create user with email + password |
| `/api/auth/sign-in/email` | POST | Sign in with email + password |
| `/api/auth/sign-out` | POST | Sign out (clears session cookie) |
| `/api/auth/get-session` | GET | Current session JSON (or 401) |
| `/api/auth/organization/create` | POST | Create organization |
| `/api/auth/organization/list` | GET | List organizations the user is a member of |
| `/api/auth/organization/set-active` | POST | Set the active organization |
| `/api/auth/organization/invite-member` | POST | Invite a user by email |
| `/api/auth/organization/accept-invitation` | POST | Accept a pending invitation |
| `/api/auth/organization/cancel-invitation` | POST | Cancel a pending invitation |
| `/api/auth/organization/list-invitations` | GET | List pending invitations for the active org |
| `/api/auth/organization/remove-member` | POST | Remove a member |
| `/api/auth/organization/update-member-role` | POST | Change a member's role |

For the full & always-current list, see the [Better Auth docs](https://better-auth.com/docs/integrations/next).

### Source files
- `app/api/auth/[...all]/route.ts` — `toNextJsHandler(auth)` catch-all
- `lib/auth.ts` — `betterAuth({...})` instance
- `lib/auth-client.ts` — `createAuthClient()` for React/UI

### Notes
- This folder is **excluded** from `proxy.ts` matcher so the catch-all can run without edge redirects.
- The handlers set their own cookies via the `nextCookies` plugin — no manual cookie management.
