/**
 * Liveness + database readiness probe for load balancers and uptime checks.
 * Public by design: it exposes no tenant data and no secrets.
 */
import { NextResponse } from "next/server"

import { prisma } from "@/lib/prisma"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

export async function GET(): Promise<NextResponse> {
  const started = Date.now()
  let db: "ok" | "error" = "ok"
  try {
    await prisma.$queryRaw`SELECT 1`
  } catch {
    db = "error"
  }

  return NextResponse.json(
    {
      status: db === "ok" ? "ok" : "degraded",
      db,
      version: process.env.npm_package_version ?? "0.0.1",
      latencyMs: Date.now() - started,
      timestamp: new Date().toISOString(),
    },
    {
      status: db === "ok" ? 200 : 503,
      headers: { "cache-control": "no-store" },
    },
  )
}
