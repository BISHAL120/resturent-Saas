/**
 * Better Auth catch-all route handler.
 *
 * Mounts at /api/auth/* and handles every auth action — sign-in, sign-up,
 * sign-out, session refresh, organization CRUD, invitations, etc.
 *
 * Docs: https://better-auth.com/docs/integrations/next
 */
import { toNextJsHandler } from "better-auth/next-js"

import { auth } from "@/lib/auth"

export const { GET, POST } = toNextJsHandler(auth)
