"use client"

/**
 * useActiveBranch — picks the active branch for the current user.
 *
 * For a single-branch tenant (the common case after self-serve signup),
 * this returns that branch without any work. For multi-branch tenants,
 * it stores the selection in sessionStorage so navigating between pages
 * doesn't reset it.
 *
 * Falls back to the first branch if none is selected yet.
 */
import * as React from "react"

import { useBranches } from "./branches"
import { useActiveOrg } from "@/lib/auth-context"

const KEY = "activeBranchId"

export function useActiveBranch() {
  const activeOrg = useActiveOrg()
  const branches = useBranches(activeOrg?.id)

  // Resolve the branch id from the list — SSR-safe: only the first
  // branch is considered during the initial render so server output
  // matches the first client render (no hydration mismatch). The
  // sessionStorage override is read in an effect below and stored as
  // state, triggering a single re-render after hydration.
  const fallbackId = branches.data?.[0]?.id

  const [storedOverride, setStoredOverride] = React.useState<string | null>(null)
  const [hydrated, setHydrated] = React.useState(false)

  React.useEffect(() => {
    // Read once, in an async callback so this stays client-only (SSR can't
    // disagree with the first client render) without synchronously setting
    // state inside the effect body.
    const t = setTimeout(() => {
      if (typeof window !== "undefined") {
        const stored = sessionStorage.getItem(KEY)
        if (stored) setStoredOverride(stored)
      }
      setHydrated(true)
    }, 0)
    return () => clearTimeout(t)
  }, [])

  const branchId = React.useMemo(() => {
    if (!branches.data || branches.data.length === 0) return undefined
    if (
      hydrated &&
      storedOverride &&
      branches.data.some((b) => b.id === storedOverride)
    ) {
      return storedOverride
    }
    return fallbackId
  }, [branches.data, hydrated, storedOverride, fallbackId])

  // Persist the resolved choice for the next page — but only after the
  // stored override has been read, otherwise the fallback branch would
  // clobber the user's saved selection on every navigation.
  React.useEffect(() => {
    if (hydrated && branchId && typeof window !== "undefined") {
      sessionStorage.setItem(KEY, branchId)
    }
  }, [hydrated, branchId])

  return {
    branchId,
    branches: branches.data ?? [],
    isLoading: branches.isLoading || !hydrated,
    error: branches.error,
  }
}
