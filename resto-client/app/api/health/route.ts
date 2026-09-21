/**
 * @module health
 * @path /api/health
 * @method GET
 * @summary Liveness probe — verifies DB connectivity.
 *
 * @response 200 { success: true, data: { status: "ok", db: "up", timestamp: "2026-09-21T15:00:00.000Z" } }
 * @response 503 { success: false, error: { code: "DB_DOWN", ... } }
 *
 * @since 2026-09-21
 */
import { prisma } from "@/lib/prisma"
import { ok, fail, withApi } from "../_shared"

export const GET = withApi(async () => {
  try {
    await prisma.$queryRaw`SELECT 1`
    return ok({
      status: "ok",
      db: "up",
      timestamp: new Date().toISOString(),
    })
  } catch (err) {
    return fail(
      "DB_DOWN",
      err instanceof Error ? err.message : "Database unreachable",
      503,
    )
  }
})
