/**
 * Pure identity rules. Kept free of Prisma and Next so they can be unit-tested
 * and reused by a future identity service.
 */
import type { RoleName } from "@/lib/rbac"

export function isRemovingAdmin(
  current: readonly string[],
  next: readonly RoleName[],
): boolean {
  return current.includes("Admin") && !next.includes("Admin")
}

export type InvitationState =
  | "ok"
  | "used"
  | "expired"
  | "wrong_email"
  | "no_roles"

/**
 * Whether an invitation can be accepted right now by the signed-in user.
 * Pure so the service and unit tests share one rule.
 */
export function invitationState(
  invitation: {
    status: string
    expiresAt: Date
    email: string
    roles: readonly string[]
  },
  userEmail: string,
  now = new Date(),
): InvitationState {
  if (invitation.email.toLowerCase() !== userEmail.toLowerCase()) {
    return "wrong_email"
  }
  if (invitation.status !== "pending") return "used"
  if (invitation.expiresAt <= now) return "expired"
  if (invitation.roles.length === 0) return "no_roles"
  return "ok"
}
