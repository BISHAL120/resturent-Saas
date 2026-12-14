import pino from "pino"

import { env } from "@/config/env"

const isTest = env().NODE_ENV === "test"

export const logger = pino({
  level: isTest ? "silent" : env().LOG_LEVEL,
  redact: {
    paths: [
      "req.headers.authorization",
      "req.headers.cookie",
      "req.headers.x-order-token",
      "req.headers.x-proxy-secret",
      "res.headers.set-cookie",
      "password",
      "passwordHash",
      "passwordResetToken",
      "token",
      "sessionToken",
      "oneTimeToken",
      "otp",
      "secret",
      "apiKey",
      "guestToken",
      "guestTokenHash",
      "trackingToken",
      "resetToken",
    ],
    censor: "[redacted]",
  },
  transport:
    env().NODE_ENV === "development" && !isTest
      ? {
          target: "pino-pretty",
          options: { colorize: true, singleLine: true },
        }
      : undefined,
})
