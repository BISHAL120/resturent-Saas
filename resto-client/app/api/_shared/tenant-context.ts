/**
 * Tenant context — what every authenticated route handler needs to do its
 * job safely. Resolved from Better Auth's session by `withTenant` (see
 * `tenant-guard.ts`).
 *
 * Rules of the road:
 *  - `organizationId` is the Better Auth organization id (= app Organization
 *    id, created together during signup).
 *  - `userId` is the Better Auth user id (matches User.email).
 *  - `role` is one of Better Auth's defaults: "owner" | "admin" | "member".
 *    Extend later with custom roles via `createAccessControl`.
 *  - `employeeId` is the app Employee row linked to this user (added in
 *    a follow-up milestone when we wire Employee↔User).
 *  - `branchId` is optional — resolved lazily via `requireBranch()`.
 */
import type { NextRequest } from "next/server"

import type { ActorContext } from "./identity"

export type TenantContext = ActorContext & {
  userId: string
  organizationId: string
  role: "owner" | "admin" | "member" | string
  employeeId?: string
}

export type RouteContextWithTenant<P = unknown> = {
  params: Promise<P>
  tenant: TenantContext
}
