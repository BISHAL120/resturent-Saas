import "dotenv/config"

import { env } from "@/config/env"
import { logger } from "@/core/logging/logger"
import { prisma } from "@/lib/prisma"
import { startJobWorkers, stopJobWorkers } from "@/modules/jobs"

let shuttingDown = false

async function shutdown(signal: string): Promise<void> {
  if (shuttingDown) return
  shuttingDown = true
  logger.info({ signal }, "job worker shutting down")
  await stopJobWorkers()
  await prisma.$disconnect()
  process.exit(0)
}

async function main(): Promise<void> {
  const e = env()
  if (e.JOBS_MODE === "off") {
    logger.warn("JOBS_MODE=off, job worker exiting")
    return
  }

  await startJobWorkers()
  logger.info(
    {
      mode: e.JOBS_MODE,
      concurrency: e.JOBS_CONCURRENCY,
      schema: e.JOBS_SCHEMA,
    },
    "job worker listening",
  )
}

process.on("SIGTERM", () => void shutdown("SIGTERM"))
process.on("SIGINT", () => void shutdown("SIGINT"))
process.on("unhandledRejection", (reason) => {
  logger.error({ reason }, "unhandled rejection")
})
process.on("uncaughtException", (error) => {
  logger.fatal({ error }, "uncaught exception")
  void shutdown("uncaughtException")
})

void main().catch((error) => {
  logger.fatal({ error }, "job worker failed to start")
  process.exit(1)
})
