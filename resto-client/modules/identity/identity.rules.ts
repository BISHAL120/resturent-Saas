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

/**
 * Mirror the app roles onto Better Auth's organization role. Ownership is
 * never downgraded implicitly: a member who owns the tenant stays "owner".
 */
export function nextAuthRole(
  currentAuthRole: string,
  nextRoles: readonly RoleName[],
): string {
  if (currentAuthRole === "owner") return "owner"
  return nextRoles.includes("Admin") ? "admin" : "member"
}
