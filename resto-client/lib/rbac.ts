/**
 * Role-based access control — the single source of truth for app roles.
 *
 * Roles are stored per tenant on `Member.roles` as a plain `string[]`, so a
 * member can hold several at once (e.g. ["Manager", "Waiter"]). Every check
 * is a simple `roles.includes("<Role>")` via `hasRole()` below.
 *
 * Edge/Node-safe: no server-only imports, so it is shared by `proxy.ts`,
 * server components, server actions and client components.
 */

export const Role = {
  Admin: "Admin",
  Manager: "Manager",
  Waiter: "Waiter",
  Kitchen: "Kitchen",
} as const

export type RoleName = (typeof Role)[keyof typeof Role]

/** Ordered list — also the order dashboards are suggested after sign-in. */
export const ALL_ROLES: readonly RoleName[] = [
  Role.Admin,
  Role.Manager,
  Role.Waiter,
  Role.Kitchen,
]

/** `roles.includes(role)` — checking if array contains required role */
export function contains(
  roles: readonly string[] | null | undefined,
  role: string,
): boolean {
  if (!Array.isArray(roles)) return false
  return roles.includes(role)
}

/** Check if role array contains the required role */
export function hasRole(
  roles: readonly string[] | null | undefined,
  role: RoleName,
): boolean {
  return contains(roles, role)
}

export function isRoleName(value: unknown): value is RoleName {
  return typeof value === "string" && (ALL_ROLES as readonly string[]).includes(value)
}

/** Drop unknown values and duplicates, keep canonical order. */
export function normalizeRoles(input: readonly unknown[]): RoleName[] {
  return ALL_ROLES.filter((r) => input.includes(r))
}

/** Role-gated dashboard route prefixes → the role each one requires. */
export const ROLE_ROUTES: ReadonlyArray<{ prefix: string; role: RoleName }> = [
  { prefix: "/admin", role: Role.Admin },
  { prefix: "/manager", role: Role.Manager },
  { prefix: "/waiter", role: Role.Waiter },
  { prefix: "/kitchen", role: Role.Kitchen },
]

/** Returns the role required for `pathname`, or `null` if it isn't gated. */
export function requiredRoleFor(pathname: string): RoleName | null {
  const match = ROLE_ROUTES.find(
    ({ prefix }) => pathname === prefix || pathname.startsWith(`${prefix}/`),
  )
  return match?.role ?? null
}

/** Dashboard path for a role, e.g. "Kitchen" → "/kitchen". */
export function dashboardPathFor(role: RoleName): string {
  return ROLE_ROUTES.find((r) => r.role === role)!.prefix
}

/** First dashboard the member may open, or `null` when they hold no role. */
export function homePathFor(roles: readonly string[]): string | null {
  const first = ALL_ROLES.find((r) => hasRole(roles, r))
  return first ? dashboardPathFor(first) : null
}
