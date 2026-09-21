/**
 * @module invitations-by-id
 * @path /api/invitations/:invitationId
 *
 * GET    — fetch an invitation by id (used by the accept-invitation page).
 * DELETE — cancel a pending invitation. Owner/admin only.
 *
 * @auth Better Auth session required. GET works unauthenticated (so the
 *       accept page can render the invitation details before the user
 *       signs in). DELETE requires tenant-scoped owner/admin role.
 */
import { z } from "zod"

import { auth } from "@/lib/auth"
import { prisma } from "@/lib/prisma"

import { ForbiddenError, NotFoundError, ValidationError } from "../../_shared/errors"
import { ok, withApi } from "../../_shared/handler"
import { parseParams } from "../../_shared/validate"
import { withTenant } from "../../_shared/tenant-guard"

const paramsSchema = z.object({
  invitationId: z.string().min(1).max(80),
})

export const GET = withApi(async (req, { params }) => {
  const { invitationId } = await parseParams({ params }, paramsSchema)

  const inv = await prisma.invitation.findUnique({
    where: { id: invitationId },
    select: {
      id: true,
      email: true,
      role: true,
      status: true,
      expiresAt: true,
      organizationId: true,
      organization: { select: { id: true, name: true, slug: true, logoUrl: true } },
    },
  })
  if (!inv) throw new NotFoundError("Invitation", invitationId)
  if (inv.status !== "pending") {
    throw new ValidationError(`Invitation is ${inv.status}`)
  }
  if (inv.expiresAt.getTime() < Date.now()) {
    throw new ValidationError("Invitation has expired")
  }

  return ok({
    invitationId: inv.id,
    email: inv.email,
    role: inv.role,
    status: inv.status,
    expiresAt: inv.expiresAt.toISOString(),
    organization: inv.organization,
  })
})

export const DELETE = withApi(
  withTenant(async (req, ctx) => {
    if (!["owner", "admin"].includes(ctx.tenant.role)) {
      throw new ForbiddenError(
        "Only owners and admins can cancel invitations",
      )
    }
    const { invitationId } = await parseParams(
      { params: (ctx as unknown as { params: unknown }).params },
      paramsSchema,
    )

    const existing = await prisma.invitation.findUnique({ where: { id: invitationId } })
    if (!existing) throw new NotFoundError("Invitation", invitationId)
    if (existing.organizationId !== ctx.tenant.organizationId) {
      throw new ForbiddenError("Cannot cancel an invitation for a different organization")
    }

    await auth.api.cancelInvitation({
      body: { invitationId },
      headers: req.headers,
    })

    return ok({ invitationId, status: "canceled" })
  }),
)
