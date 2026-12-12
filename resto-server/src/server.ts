import "dotenv/config"

import { env } from "@/config/env"
import { logger } from "@/core/logging/logger"
import { prisma } from "@/lib/prisma"
import { createApp } from "@/app"

const e = env()
const app = createApp()
const server = app.listen(e.PORT, () => {
  logger.info({ port: e.PORT, env: e.NODE_ENV }, "RestoOS API listening")
})

let shuttingDown = false

async function shutdown(signal: string): Promise<void> {
  if (shuttingDown) return
  shuttingDown = true
  logger.info({ signal }, "shutting down")
  server.close(async () => {
    await prisma.$disconnect()
    process.exit(0)
  })
  setTimeout(() => process.exit(1), 10_000).unref()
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
