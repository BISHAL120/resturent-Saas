/**
 * Better Auth client — use from React components, hooks, and client-side
 * fetch helpers.
 *
 * Mirrors the server config: organization plugin enabled so we can call
 * `authClient.organization.*` from the UI.
 */
"use client"

import { createAuthClient } from "better-auth/react"
import { organizationClient } from "better-auth/client/plugins"

export const authClient = createAuthClient({
  baseURL: process.env.NEXT_PUBLIC_BETTER_AUTH_URL ?? "",
  plugins: [organizationClient()],
})

export const {
  signIn,
  signUp,
  signOut,
  useSession,
  useActiveOrganization,
  organization,
} = authClient
