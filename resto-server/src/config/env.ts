import "dotenv/config"

import { z } from "zod"

const bool = z
  .enum(["true", "false", "1", "0"])
  .transform((value) => value === "true" || value === "1")

const int = (fallback: number, min = 0, max = 1_000_000) =>
  z.coerce.number().int().min(min).max(max).default(fallback)

const schema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: int(4000, 1, 65535),
  LOG_LEVEL: z
    .enum(["fatal", "error", "warn", "info", "debug", "trace", "silent"])
    .default("info"),

  DATABASE_URL: z.string().min(1, "DATABASE_URL is required"),
  BETTER_AUTH_SECRET: z
    .string()
    .min(32, "BETTER_AUTH_SECRET must be at least 32 characters"),
  BETTER_AUTH_URL: z.string().url().default("http://localhost:4000"),
  ROOT_DOMAIN: z.string().min(1).default("localhost:4000"),

  CORS_ORIGINS: z.string().default(""),
  TRUSTED_ORIGINS: z.string().default(""),
  TRUST_PROXY: bool.default(false),
  TRUST_TENANT_HEADER: bool.default(false),
  TENANT_HEADER_SECRET: z.string().default(""),
  COOKIE_SECURE: bool.default(false),

  GENERAL_RATE_LIMIT: int(300, 1, 100_000),
  AUTH_RATE_LIMIT: int(10, 1, 10_000),
  GUEST_QUOTE_RATE_LIMIT: int(30, 1, 10_000),
  GUEST_ORDER_RATE_LIMIT: int(10, 1, 10_000),
  WORKSPACE_RATE_LIMIT: int(5, 1, 10_000),
})

export type Env = z.infer<typeof schema> & {
  corsOrigins: string[]
  trustedOrigins: string[]
}

let cached: Env | null = null

function split(value: string): string[] {
  return value
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean)
}

export function env(): Env {
  if (cached) return cached
  const parsed = schema.safeParse(process.env)
  if (!parsed.success) {
    const fields = parsed.error.issues
      .map((issue) => `${issue.path.join(".")}: ${issue.message}`)
      .join("; ")
    throw new Error(`Invalid server environment: ${fields}`)
  }

  const value = parsed.data
  if (value.NODE_ENV === "production") {
    if (value.BETTER_AUTH_SECRET.includes("replace-with")) {
      throw new Error("BETTER_AUTH_SECRET still contains the example placeholder")
    }
    if (!value.COOKIE_SECURE) {
      throw new Error("COOKIE_SECURE must be true in production")
    }
    if (value.TRUST_TENANT_HEADER && value.TENANT_HEADER_SECRET.length < 24) {
      throw new Error(
        "TENANT_HEADER_SECRET must be at least 24 characters when TRUST_TENANT_HEADER is enabled",
      )
    }
  }

  cached = {
    ...value,
    corsOrigins: split(value.CORS_ORIGINS),
    trustedOrigins: split(value.TRUSTED_ORIGINS),
  }
  return cached
}

export function resetEnvCache(): void {
  cached = null
}
