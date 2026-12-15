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
  GUEST_QR_RATE_LIMIT: int(60, 1, 10_000),
  WORKSPACE_RATE_LIMIT: int(5, 1, 10_000),

  // Printed table QR tokens. Printed codes are long-lived by default; set
  // QR_TOKEN_TTL_DAYS to add an optional exp claim. An empty
  // QR_TOKEN_SECRET derives a domain-separated key from BETTER_AUTH_SECRET.
  QR_TOKEN_SECRET: z.string().default(""),
  QR_TOKEN_TTL_DAYS: int(0, 0, 3650),

  // SaaS subscription billing. Empty provider values disable that gateway;
  // the trial/demo subscription keeps working without any keys.
  PAYMENTS_PUBLIC_BASE_URL: z.string().default(""),
  BILLING_CLIENT_RETURN_URL: z.string().default(""),
  UDDOKTAPAY_BASE_URL: z.string().default(""),
  UDDOKTAPAY_API_KEY: z.string().default(""),
  UDDOKTAPAY_CHECKOUT_PATH: z.string().default("/api/checkout-v2"),
  UDDOKTAPAY_VERIFY_PATH: z.string().default("/api/verify-payment"),
  PADDLE_API_KEY: z.string().default(""),
  PADDLE_WEBHOOK_SECRET: z.string().default(""),
  PADDLE_ENVIRONMENT: z.enum(["sandbox", "live"]).default("sandbox"),
  PADDLE_TAX_CATEGORY: z.string().default("standard"),
  PADDLE_WEBHOOK_TOLERANCE_SECONDS: int(300, 0, 86_400),

  // Plans. DEMO defaults live in src/modules/billing/plans.ts; every value can
  // be overridden here or wholesale with BILLING_PLANS_JSON. Amounts are
  // integer minor units.
  BILLING_PLANS_JSON: z.string().default(""),
  BILLING_TRIAL_DAYS: int(14, 0, 365),
  BILLING_GRACE_DAYS: int(7, 0, 90),
  BILLING_PLAN_STARTER_MONTHLY_BDT: int(200_000, 0, 100_000_000),
  BILLING_PLAN_STARTER_MONTHLY_USD: int(2_900, 0, 100_000_000),
  BILLING_PLAN_STARTER_YEARLY_BDT: int(2_000_000, 0, 100_000_000),
  BILLING_PLAN_STARTER_YEARLY_USD: int(29_000, 0, 100_000_000),
  BILLING_PLAN_GROWTH_MONTHLY_BDT: int(400_000, 0, 100_000_000),
  BILLING_PLAN_GROWTH_MONTHLY_USD: int(7_900, 0, 100_000_000),
  BILLING_PLAN_GROWTH_YEARLY_BDT: int(4_000_000, 0, 100_000_000),
  BILLING_PLAN_GROWTH_YEARLY_USD: int(79_000, 0, 100_000_000),
  BILLING_PLAN_PRO_MONTHLY_BDT: int(700_000, 0, 100_000_000),
  BILLING_PLAN_PRO_MONTHLY_USD: int(14_900, 0, 100_000_000),
  BILLING_PLAN_PRO_YEARLY_BDT: int(7_000_000, 0, 100_000_000),
  BILLING_PLAN_PRO_YEARLY_USD: int(149_000, 0, 100_000_000),

  // Paddle recurring price ids (catalog prices). A plan/interval without one
  // cannot start a Paddle checkout; BDT still routes to UddoktaPay.
  PADDLE_PRICE_STARTER_MONTHLY: z.string().default(""),
  PADDLE_PRICE_STARTER_YEARLY: z.string().default(""),
  PADDLE_PRICE_GROWTH_MONTHLY: z.string().default(""),
  PADDLE_PRICE_GROWTH_YEARLY: z.string().default(""),
  PADDLE_PRICE_PRO_MONTHLY: z.string().default(""),
  PADDLE_PRICE_PRO_YEARLY: z.string().default(""),

  // Realtime WebSocket transport. Enabled by default; set REALTIME_ENABLED=false
  // to disable upgrades and make ticket issuance return 503.
  REALTIME_ENABLED: bool.default(true),
  REALTIME_TICKET_SECRET: z.string().default(""),
  REALTIME_TICKET_TTL_SECONDS: int(60, 10, 300),
  REALTIME_MAX_CONNECTIONS_PER_TENANT: int(200, 1, 100_000),
  REALTIME_MAX_CONNECTIONS_PER_IP: int(20, 1, 100_000),
  REALTIME_HEARTBEAT_MS: int(30_000, 1_000, 600_000),

  // Background jobs (pg-boss). `inprocess` runs workers inside the API process,
  // `external` expects the dedicated worker entrypoint, `off` disables enqueue.
  JOBS_MODE: z.enum(["off", "inprocess", "external"]).default("inprocess"),
  JOBS_CONCURRENCY: int(5, 1, 1_000),
  JOBS_RETRY_LIMIT: int(5, 0, 100),
  JOBS_SCHEMA: z
    .string()
    .max(63)
    .regex(
      /^[a-z_][a-z0-9_]*$/,
      "JOBS_SCHEMA must be a lowercase SQL identifier",
    )
    .default("pgboss"),

  // Outbound guest messaging. Enabled by default, but providers fall back to
  // console sinks until SMTP or an HTTP SMS gateway is configured.
  MESSAGING_ENABLED: bool.default(true),
  SMTP_HOST: z.string().default(""),
  SMTP_PORT: int(587, 1, 65535),
  SMTP_SECURE: bool.default(false),
  SMTP_USER: z.string().default(""),
  SMTP_PASS: z.string().default(""),
  SMTP_FROM: z.string().default(""),
  SMS_PROVIDER: z.enum(["console", "http"]).default("console"),
  SMS_HTTP_URL: z.string().default(""),
  SMS_HTTP_API_KEY: z.string().default(""),
  SMS_HTTP_FROM: z.string().default(""),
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
