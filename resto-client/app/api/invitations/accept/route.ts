/**
 * @module invitations-accept
 * @path /api/invitations/accept
 * @method POST
 * @summary Accept a pending invitation and become a member of the org.
 *
 * The caller must already be signed in (or sign in concurrently via
 * `/api/auth/sign-in/email`). The Better Auth `acceptInvitation` API does
 * the email-match check, then we set the new org as the caller's active
 * organization and return the org + branch ids so the client can
 * navigate to that tenant's dashboard.
 *
 * @body { invitationId: string }
 *
 * @response 200 { success: true, data: { organizationId, role, setActiveSessionToken } }
 * @response 400 { success: false, error: { code: "VALIDATION_ERROR" } }
 * @response 401 { success: false, error: { code: "UNAUTHORIZED" } }
 *
 * @example
 *   POST /api/invitations/accept { "invitationId": "inv_abc" }
 *
 * @since 2026-09-22
 */
import { z } from "zod"

import { auth } from "@/lib/auth"
import { prisma } from "@/lib/prisma"

import { UnauthorizedError, ValidationError } from "../../_shared/errors"
import { ok, withApi } from "../../_shared/handler"
import { parseJson } from "../../_shared/validate"

const bodySchema = z.object({
  invitationId: z.string().min(1).max(80),
})

export const POST = withApi(async (req) => {
  const session = await auth.api.getSession({ headers: req.headers })
  if (!session?.user) {
    throw new UnauthorizedError("Sign in before accepting an invitation")
  }

  const body = await parseJson(req, bodySchema)

  const result = await auth.api.acceptInvitation({
    body: { invitationId: body.invitationId },
    headers: req.headers,
  })

  // Resolve the member role + first branch so the client can render the
  // dashboard immediately.
  const member = await prisma.member.findUnique({
    where: {
      organizationId_userId: {
        organizationId: result.invitation.organizationId,
        userId: session.user.id,
      },
    },
  })
  if (!member) {
    throw new ValidationError("Accept succeeded but member row not found")
  }

  const firstBranch = await prisma.branch.findFirst({
    where: { organizationId: result.invitation.organizationId },
    orderBy: { createdAt: "asc" },
    select: { id: true, name: true, slug: true },
  })

  return ok({
    organizationId: result.invitation.organizationId,
    branchId: firstBranch?.id ?? null,
    role: member.role,
  })
})
