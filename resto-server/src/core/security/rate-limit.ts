import type { RequestHandler } from "express"

import { env } from "@/config/env"
import { clientIp } from "@/core/http/request-context"
import { AppError } from "@/lib/platform/errors"
import { takeToken } from "@/lib/platform/rate-limit"

export function generalRateLimit(scope: string, limit: number, windowMs = 60_000): RequestHandler {
  return (req, _res, next) => {
    const result = takeToken(`${scope}:${clientIp(req)}`, limit, windowMs)
    if (!result.ok) {
      next(
        new AppError("RATE_LIMITED", "Too many requests. Please slow down.", {
          retryAfterSeconds: result.retryAfterSeconds,
        }),
      )
      return
    }
    next()
  }
}

export function configuredGeneralRateLimit(): RequestHandler {
  return generalRateLimit("general", env().GENERAL_RATE_LIMIT)
}
