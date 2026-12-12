import type { RequestHandler } from "express"

import { logger } from "@/core/logging/logger"

export function requestLogger(): RequestHandler {
  return (req, res, next) => {
    const startedAt = process.hrtime.bigint()
    res.on("finish", () => {
      const durationMs = Number(process.hrtime.bigint() - startedAt) / 1_000_000
      logger.info(
        {
          requestId: res.getHeader("x-request-id"),
          method: req.method,
          path: req.originalUrl.split("?")[0],
          status: res.statusCode,
          durationMs: Math.round(durationMs),
          ip: req.ip,
        },
        "request",
      )
    })
    next()
  }
}
