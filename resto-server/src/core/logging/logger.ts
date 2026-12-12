import pino from "pino"

import { env } from "@/config/env"

const isTest = env().NODE_ENV === "test"

export const logger = pino({
  level: isTest ? "silent" : env().LOG_LEVEL,
  redact: {
    paths: [
      "req.headers.authorization",
      "req.headers.cookie",
      "res.headers.set-cookie",
      "password",
      "passwordHash",
      "token",
      "ott",
      "guestToken",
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
