"use server"

import { Prisma } from "@prisma/client"

import { prisma } from "@/lib/prisma"
import { Role, contains, normalizeRoles, type RoleName } from "@/lib/rbac"
import { requireRole } from "@/lib/tenant/server"

export type ActionResult<T = unknown> =
  | { success: true; data: T }
  | { success: false; error: string }

/** Guard errors that are safe to show to the user. */
class RoleChangeError extends Error {}

function isTransactionConflict(err: unknown): boolean {
  return (
    typeof err === "object" &&
    err !== null &&
    "code" in err &&
    (err as { code?: unknown }).code === "P2034"
  )
}

/**
 * Server action: update a member's assigned roles in the current tenant.
 * Only accessible by members with the "Admin" role.
 */
export async function updateMemberRolesAction(
  memberId: string,
  newRoles: string[],
): Promise<ActionResult<{ roles: RoleName[] }>> {
  try {
    const ctx = await requireRole(Role.Admin)
    const cleanedRoles = normalizeRoles(newRoles)

    await prisma.$transaction(
      async (tx) => {
        // 1. Verify target member belongs to the active tenant
        const targetMember = await tx.member.findFirst({
          where: { id: memberId, organizationId: ctx.tenant.id },
          select: { id: true, roles: true, role: true },
        })

        if (!targetMember) {
          throw new RoleChangeError("Member not found in this organization")
        }

        // 2. Prevent locking out the organization: at least one Admin must remain
        const isRemovingAdmin =
          contains(targetMember.roles, Role.Admin) &&
          !contains(cleanedRoles, Role.Admin)

        if (isRemovingAdmin) {
          const remainingAdmins = await tx.member.count({
            where: {
              organizationId: ctx.tenant.id,
              id: { not: memberId },
              roles: { has: Role.Admin },
            },
          })

          if (remainingAdmins === 0) {
            throw new RoleChangeError(
              "Cannot remove the Admin role from the last remaining admin in this organization.",
            )
          }
        }

        // 3. Update the app roles and mirror them onto Better Auth's member
        // role, otherwise demoted members keep their org-level powers on
        // /api/auth/organization/* endpoints.
        await tx.member.update({
          where: { id: memberId },
          data: {
            roles: cleanedRoles,
            role: contains(cleanedRoles, Role.Admin)
              ? targetMember.role === "owner"
                ? "owner"
                : "admin"
              : "member",
          },
        })
      },
      // Serializable so two concurrent demotions can't both pass the
      // "last remaining admin" check and leave the org without an Admin.
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    )

    return { success: true, data: { roles: cleanedRoles } }
  } catch (err) {
    if (err instanceof RoleChangeError) {
      return { success: false, error: err.message }
    }
    if (isTransactionConflict(err)) {
      return {
        success: false,
        error: "Someone else changed roles at the same time. Please try again.",
      }
    }
    return { success: false, error: "Failed to update member roles" }
  }
}
