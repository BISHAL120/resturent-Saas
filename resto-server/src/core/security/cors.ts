import type { RequestHandler } from "express"
import cors from "cors"

import { env } from "@/config/env"

const ALLOWED_HEADERS = [
  "content-type",
  "idempotency-key",
  "x-request-id",
  "x-order-token",
  "x-proxy-secret",
]

export function corsMiddleware(): RequestHandler {
  const e = env()
  const allowed = new Set(
    [...e.corsOrigins, ...e.trustedOrigins].map((origin) => origin.toLowerCase()),
  )

  return cors({
    credentials: true,
    methods: ["GET", "HEAD", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: ALLOWED_HEADERS,
    exposedHeaders: ["x-request-id", "retry-after"],
    maxAge: 600,
    origin(origin, callback) {
      // Native/server clients send no Origin. Browsers with an Origin must be
      // explicitly allowlisted; never use "*" with credentials.
      if (!origin) return callback(null, true)
      callback(null, allowed.has(origin.toLowerCase()))
    },
  })
}
