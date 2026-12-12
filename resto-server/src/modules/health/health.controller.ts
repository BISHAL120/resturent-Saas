import type { Request, Response } from "express"

import { prisma } from "@/lib/prisma"

const startedAt = Date.now()

export async function healthController(_req: Request, res: Response): Promise<void> {
  const before = performance.now()
  try {
    await prisma.$queryRaw`SELECT 1`
    const latencyMs = Math.round(performance.now() - before)
    res.status(200).json({
      status: "ok",
      db: "up",
      version: "0.1.0",
      uptimeSeconds: Math.floor((Date.now() - startedAt) / 1000),
      latencyMs,
      timestamp: new Date().toISOString(),
    })
  } catch {
    res.status(503).json({
      status: "degraded",
      db: "down",
      version: "0.1.0",
      uptimeSeconds: Math.floor((Date.now() - startedAt) / 1000),
      timestamp: new Date().toISOString(),
    })
  }
}
