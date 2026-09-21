/**
 * @module invitations
 * @path /api/invitations
 * @method POST
 * @summary Invite a user to the active organization by email.
 *
 * Wraps Better Auth's `createInvitation` with the tenant guard. Only
 * `owner` and `admin` members can send invitations.
 *
 * @body { email: string, role?: "owner"|"admin"|"member" }
 *
 * @response 201 { success: true, data: { invitationId, organizationId, email, role, expiresAt, status } }
 * @response 400 { success: false, error: { code: "VALIDATION_ERROR" } }
 * @response 401 { success: false, error: { code: "UNAUTHORIZED" } }
 * @response 403 { success: false, error: { code: "FORBIDDEN" } }
 *
 * @example
 *   POST /api/invitations
 *   { "email": "chef@saffronandsalt.com", "role": "admin" }
 *
 * @since 2026-09-22
 */
import { z } from "zod"

import { withApi, withTenant, parseJson } from "../_shared"

const bodySchema = z.object({
  email: z.string().email().max(200),
  role: z.enum(["owner", "admin", "member"]).default("member"),
})

export const POST = withApi(
  withTenant(async (req, ctx) => {
    if (!["owner", "admin"].includes(ctx.tenant.role)) {
      throw new (await import("../_shared/errors")).ForbiddenError(
        "Only owners and admins can send invitations",
      )
    }

    const body = await parseJson(req, bodySchema)

    const { auth } = await import("@/lib/auth")
    const invitation = await auth.api.createInvitation({
      body: {
        organizationId: ctx.tenant.organizationId,
        email: body.email,
        role: body.role,
      },
      headers: req.headers,
    })

    return (await import("../_shared")).ok(
      {
        invitationId: invitation.id,
        organizationId: ctx.tenant.organizationId,
        email: invitation.email,
        role: invitation.role,
        expiresAt: invitation.expiresAt,
        status: invitation.status,
      },
      { status: 201 },
    )
  }),
)
