/**
 * Better Auth client — use from React components, hooks, and client-side
 * fetch helpers.
 *
 * Mirrors the server config: organization plugin enabled so we can call
 * `authClient.organization.*` from the UI.
 */
"use client"

import { createAuthClient } from "better-auth/react"
import { organizationClient, oneTimeTokenClient } from "better-auth/client/plugins"

export const authClient = createAuthClient({
  // The app serves its own `/api/auth/*` routes, so the browser should always
  // call the origin it was loaded from. A base URL pinned at build time (the
  // NEXT_PUBLIC_BETTER_AUTH_URL env) silently breaks sign-in whenever the dev
  // server runs on a different port — it sends auth calls to the stale origin.
  baseURL: typeof window !== "undefined" ? window.location.origin : undefined,
  plugins: [organizationClient(), oneTimeTokenClient()],
})

export const {
  signIn,
  signUp,
  signOut,
  useSession,
  useActiveOrganization,
  organization,
} = authClient
