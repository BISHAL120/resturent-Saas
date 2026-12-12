import { z } from "zod"

import type { Contract } from "@/core/http/contract"
import { Role } from "@/lib/rbac"

export const staffSignupBody = z
  .object({
    name: z.string().trim().min(1).max(100),
    email: z.string().trim().toLowerCase().email().max(200),
    password: z.string().min(8).max(128),
    role: z.enum([Role.Waiter, Role.Kitchen]),
  })
  .strict()

export const staffSignupContract: Contract<
  z.infer<typeof staffSignupBody>
> = {
  method: "POST",
  path: "/api/v1/auth/staff-signup",
  summary: "Request staff access to a workspace; the member starts inactive.",
  auth: { kind: "guest" },
  body: staffSignupBody,
  successStatus: 201,
  rateLimit: { limit: 5, windowMs: 60_000 },
  errors: [
    "VALIDATION_ERROR",
    "FORBIDDEN",
    "DUPLICATE",
    "STATE_CONFLICT",
    "TENANT_NOT_FOUND",
  ],
}
