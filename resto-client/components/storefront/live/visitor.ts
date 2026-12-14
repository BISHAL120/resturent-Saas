"use client"

import * as React from "react"

import { useParams } from "next/navigation"

import { ensureVisitorId, resetVisitorId } from "@/lib/guest-identity"

/** Tenant-namespaced anonymous visitor ID used by storefront screens. */
export function useGuestVisitor() {
  const params = useParams<{ slug?: string }>()
  const slug = typeof params?.slug === "string" ? params.slug : ""

  const [visitorId, setVisitorId] = React.useState<string | null>(() =>
    slug && typeof window !== "undefined" ? ensureVisitorId(slug) : null,
  )

  const reset = React.useCallback(() => {
    if (!slug) return
    setVisitorId(resetVisitorId(slug))
  }, [slug])

  return { slug, visitorId, reset }
}
