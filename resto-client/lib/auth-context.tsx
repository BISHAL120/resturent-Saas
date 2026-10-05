/**
 * Client-side auth context.
 *
 * Wraps `authClient.useSession()` + the BA org plugin's
 * `useActiveOrganization()` hook and exposes a stable API:
 *   - `useUser()`         → `{ id, name, email, image } | null`
 *   - `useActiveOrg()`    → `{ id, name, slug, logo } | null`
 *   - `useSwitchOrg()`    → `(orgId) => Promise<void>`
 *
 * `useSwitchOrg()` calls Better Auth's org plugin `setActive` directly and
 * refreshes the server tree so the new active org is reflected.
 */
"use client"

import * as React from "react"

import { useRouter } from "next/navigation"
import { useQueryClient } from "@tanstack/react-query"
import { toast } from "sonner"

import {
  authClient,
  useActiveOrganization,
  useSession,
} from "@/lib/auth-client"
import { apexUrl } from "@/lib/tenant/domain"

export type AuthedUser = {
  id: string
  name: string
  email: string
  image?: string | null
}

export type ActiveOrg = {
  id: string
  name: string
  slug: string
  logo?: string | null
}

export function useUser(): AuthedUser | null {
  const { data } = useSession()
  if (!data) return null
  return {
    id: data.user.id,
    name: data.user.name,
    email: data.user.email,
    image: data.user.image ?? null,
  }
}

export function useActiveOrg(): ActiveOrg | null {
  const { data } = useActiveOrganization()
  if (!data) return null
  return {
    id: data.id,
    name: data.name,
    slug: data.slug,
    logo: data.logo ?? null,
  }
}

export function useSignOut() {
  return React.useCallback(async () => {
    try {
      await authClient.signOut()
    } finally {
      // The dashboard runs on a tenant subdomain, where /sign-in does not
      // exist — send the browser back to the apex sign-in page.
      window.location.href = apexUrl("/sign-in")
    }
  }, [])
}

export function useSwitchOrg() {
  const router = useRouter()
  const queryClient = useQueryClient()
  return React.useCallback(
    async (organizationId: string) => {
      const res = await authClient.organization.setActive({ organizationId })
      if (res?.error) {
        const message = res.error.message || "Failed to switch organization"
        toast.error(message)
        throw new Error(message)
      }
      // Drop cached queries so no tenant-scoped data survives the switch.
      queryClient.clear()
      router.refresh()
    },
    [queryClient, router],
  )
}
