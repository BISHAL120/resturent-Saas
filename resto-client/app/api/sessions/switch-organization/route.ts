/**
 * @module sessions-switch-organization
 * @path /api/sessions/switch-organization
 * @method POST
 * @summary Switch the active organization for the current session.
 *
 * Required for users who belong to multiple tenants (e.g. a group owner
 * running 3 restaurant brands). After switching, all subsequent
 * `withTenant`-protected requests will scope to the new org.
 *
 * @auth Better Auth session required.
 *
 * @body { organizationId: string }
 *
 * @response 200 { success: true, data: { organizationId, activeOrganizationId } }
 * @response 400 { success: false, error: { code: "VALIDATION_ERROR" } }
 * @response 401 { success: false, error: { code: "UNAUTHORIZED" } }
 * @response 403 { success: false, error: { code: "FORBIDDEN" } }
 *
 * @example
 *   POST /api/sessions/switch-organization { "organizationId": "org_abc" }
 *
 * @since 2026-09-22
 */
import { z } from "zod"

import { auth } from "@/lib/auth"
import { prisma } from "@/lib/prisma"

import { ForbiddenError, UnauthorizedError, ValidationError } from "../../_shared/errors"
import { ok, withApi } from "../../_shared/handler"
import { parseJson } from "../../_shared/validate"

const bodySchema = z.object({
  organizationId: z.string().min(1).max(80),
})

export const POST = withApi(async (req) => {
  const session = await auth.api.getSession({ headers: req.headers })
  if (!session?.user) throw new UnauthorizedError()

  const body = await parseJson(req, bodySchema)

  // Preflight: must be a member of the target org.
  const member = await prisma.member.findUnique({
    where: {
      organizationId_userId: {
        organizationId: body.organizationId,
        userId: session.user.id,
      },
    },
  })
  if (!member) throw new ForbiddenError("Not a member of that organization")

  // Verify the matching app Organization exists (defense in depth — if
  // Better Auth and app data ever drift, this catches it).
  const org = await prisma.organization.findUnique({
    where: { id: body.organizationId },
    select: { id: true, status: true },
  })
  if (!org) throw new ValidationError("App-side organization row missing")
  if (org.status !== "active") {
    throw new ForbiddenError("Organization is suspended")
  }

  await auth.api.setActiveOrganization({
    body: { organizationId: body.organizationId },
    headers: req.headers,
  })

  return ok({
    organizationId: org.id,
    activeOrganizationId: body.organizationId,
  })
})
