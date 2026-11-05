# Identity and access

## Purpose

Owns the tenant, its members, their roles and the subscription gate. Everything
else in the platform depends on this module.

## Actors

| Actor | Capability |
|---|---|
| Admin (owner) | settings, members, roles, billing; may enter all four panels |
| Manager | operations panel; no identity access |
| Waiter | floor panel; no identity access |
| Kitchen | kitchen panel; no identity access |

## Rules

1. Membership and roles are read from the database on every request; the session
   only identifies the user.
2. A member must be active to use any panel or API. Public staff signup creates
   an inactive member; an Admin approves it from Staff roles.
3. A staff session is bound to one workspace at sign-in. A request for another
   tenant is rejected with `TENANT_MISMATCH`; the browser clears the session and
   asks the user to sign in again for the new workspace.
4. Removing the last Admin is impossible (STATE_CONFLICT), enforced inside a
   Serializable transaction.
5. Better Auth's organization role mirrors the app roles: owner is preserved,
   otherwise admin when Admin is present, else member.
6. Every settings/role change writes an AuditLog row in the same transaction.
7. A lapsed subscription blocks non-admins; admins keep access so billing can be
   fixed.

## Data

Organization, Member, Invitation, Subscription (plus Better Auth's User, Session,
Account, Verification).

## Flow

    Admin PATCH /api/v1/admin/members/[memberId]
      -> resolve tenant from host + membership
      -> role check (Admin)
      -> parse roles
      -> transaction (Serializable)
           -> target member in this tenant?
           -> last-admin guard
           -> update roles + auth role
           -> audit row
      -> 200 updated member | 404 | 409

## Endpoints

- [Admin API](../api/admin.md) - settings and members.

## Billing

`GET /api/v1/admin/billing` returns the latest subscription's plan, status,
trial/period end, cancellation flag and seats. The settings screen renders it as
a "Plan & billing" card. Billing stays read-only in this phase (no provider).

## Invitations

Admins can invite a teammate by email, list pending invitations and revoke one:

- `GET /api/v1/admin/invitations`
- `POST /api/v1/admin/invitations` (email only; duplicates return `409`)
- `DELETE /api/v1/admin/invitations/[invitationId]`

The Staff roles screen embeds an invitations panel (create, list, revoke).
Acceptance is handled at `/invitations/accept?id=<invitationId>` through
Better Auth's organization endpoint; signed-out visitors are sent to login and
returned to the link. App roles are assigned after acceptance. Email delivery
depends on a configured provider (console in development).

## Not implemented yet

An invitations management screen, SSO, MFA and per-capability permissions are
tracked in the roadmap.