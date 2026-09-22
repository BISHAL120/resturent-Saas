/**
 * Wrap a route handler so it always returns a JSON envelope and converts errors.
 *
 * Usage:
 *   export const POST = withApi(async (req, ctx) => { ... return ok(data) })
 *   // Tenant-scoped:
 *   export const GET = withApi(withTenant(async (req, ctx) => {
 *     // ctx.tenant.organizationId is guaranteed here
 *   }))
 */
import type { NextRequest } from "next/server"
import { ZodError } from "zod"

import { ApiError, ForbiddenError, ValidationError } from "./errors"
import { fail, ok } from "./envelope"
import type { TenantContext } from "./tenant-context"

type HandlerCtx<P = unknown> = {
  params: Promise<P>
  tenant?: TenantContext
}

export type ApiHandler<P = unknown> = (
  req: NextRequest,
  ctx: HandlerCtx<P>,
) => Promise<Response>

export function withApi<P = unknown>(fn: ApiHandler<P>): ApiHandler<P> {
  return async (req, ctx) => {
    try {
      return await fn(req, ctx)
    } catch (err) {
      if (err instanceof ZodError) {
        const details = err.flatten
          ? err.flatten()
          : { issues: err.issues }
        return fail(
          "VALIDATION_ERROR",
          "Request validation failed",
          400,
          details,
        )
      }
      if (err instanceof ValidationError) {
        return fail(err.code, err.message, err.status, err.details)
      }
      if (err instanceof ApiError) {
        return fail(err.code, err.message, err.status, err.details)
      }
      // Unknown error
      // eslint-disable-next-line no-console
      console.error("[api] Unhandled error:", err)
      return fail(
        "INTERNAL_ERROR",
        err instanceof Error ? err.message : "Internal server error",
        500,
      )
    }
  }
}

export { ok, fail }

/**
 * Role gate for handlers. The active tenant must be in one of the allowed
 * roles. Throws `ForbiddenError` (→ 403) when the caller is a member but
 * not authorized for this action.
 *
 * Usage (inside a `withTenant`-wrapped handler):
 *
 *   requireRole(ctx.tenant, "owner")
 *   requireRole(ctx.tenant, "owner", "admin")
 */
export function requireRole(
  tenant: TenantContext,
  ...allowed: Array<"owner" | "admin" | "member" | string>
): void {
  if (!allowed.includes(tenant.role)) {
    throw new ForbiddenError(
      `Requires role: ${allowed.join(" | ")} (you are: ${tenant.role})`,
    )
  }
}
