import type { Request, Response } from "express"

import { prisma } from "@/lib/prisma"
import { jobsStatus } from "@/modules/jobs"

const startedAt = Date.now()

function uptimeSeconds(): number {
  return Math.floor((Date.now() - startedAt) / 1000)
}

/**
 * Liveness: the process is up and serving requests. Deliberately does not
 * touch the database, so a database outage does not cause an orchestrator to
 * restart-loop the API. Use /api/health for readiness.
 */
export function livenessController(_req: Request, res: Response): void {
  res.status(200).json({
    status: "ok",
    version: "0.1.0",
    uptimeSeconds: uptimeSeconds(),
    timestamp: new Date().toISOString(),
  })
}

/**
 * Readiness: verifies the database and reports the jobs mode. Returns 503
 * when the database is unreachable so a load balancer stops routing traffic.
 */
export async function healthController(_req: Request, res: Response): Promise<void> {
  const before = performance.now()
  const jobs = jobsStatus()
  try {
    await prisma.$queryRaw`SELECT 1`
    const latencyMs = Math.round(performance.now() - before)
    res.status(200).json({
      status: "ok",
      db: "up",
      version: "0.1.0",
      uptimeSeconds: uptimeSeconds(),
      latencyMs,
      jobs: { mode: jobs.mode, started: jobs.started },
      timestamp: new Date().toISOString(),
    })
  } catch {
    res.status(503).json({
      status: "degraded",
      db: "down",
      version: "0.1.0",
      uptimeSeconds: uptimeSeconds(),
      jobs: { mode: jobs.mode, started: jobs.started },
      timestamp: new Date().toISOString(),
    })
  }
}
