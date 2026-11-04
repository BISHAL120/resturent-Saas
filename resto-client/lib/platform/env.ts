/**
 * Server environment contract. Parsed once and cached; a missing or weak
 * secret fails closed instead of letting Better Auth run with a default.
 */
import { z } from "zod"

const schema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  DATABASE_URL: z.string().min(1, "DATABASE_URL is required"),
  BETTER_AUTH_SECRET: z
    .string()
    .min(32, "BETTER_AUTH_SECRET must be at least 32 characters"),
  BETTER_AUTH_URL: z.string().min(1).optional(),
  NEXT_PUBLIC_ROOT_DOMAIN: z.string().min(1).default("localhost:3000"),
})

export type ServerEnv = z.infer<typeof schema>

let cached: ServerEnv | null = null

export function env(): ServerEnv {
  if (cached) return cached
  const parsed = schema.safeParse(process.env)
  if (!parsed.success) {
    const fields = parsed.error.issues
      .map((issue) => issue.path.join(".") + ": " + issue.message)
      .join("; ")
    throw new Error("Invalid server environment: " + fields)
  }
  cached = parsed.data
  return cached
}

/** Test helper: forget the parsed value after changing process.env. */
export function resetEnvCache(): void {
  cached = null
}
