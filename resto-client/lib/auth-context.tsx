/**
 * Client-side auth context.
 *
 * Wraps `authClient.useSession()` + the BA org plugin's
 * `useActiveOrganization()` hook and exposes a stable API:
 *   - `useUser()`         → `{ id, name, email, image } | null`
 *   - `useActiveOrg()`    → `{ id, name, slug, logo } | null`
 *   - `useSwitchOrg()`    → `(orgId) => Promise<void>`
 *
 * `useSwitchOrg()` calls our own `POST /api/sessions/switch-organization`
 * endpoint, which calls BA's `setActive` under the hood, then refetches
 * the session.
 */
"use client"

import * as React from "react"

import { useRouter } from "next/navigation"
import { toast } from "sonner"

import {
  authClient,
  useActiveOrganization,
  useSession,
} from "@/lib/auth-client"
import { api } from "@/lib/api/client"

import { extractErrorMessage } from "./api/client"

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
  const router = useRouter()
  return React.useCallback(async () => {
    try {
      await authClient.signOut()
    } finally {
      router.replace("/sign-in")
      router.refresh()
    }
  }, [router])
}

export function useSwitchOrg() {
  const router = useRouter()
  return React.useCallback(
    async (organizationId: string) => {
      try {
        await api.post("/api/sessions/switch-organization", { organizationId })
        router.refresh()
      } catch (err) {
        toast.error(extractErrorMessage(err))
        throw err
      }
    },
    [router],
  )
}
