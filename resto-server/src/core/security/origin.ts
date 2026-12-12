import { env } from "@/config/env"
import { AppError } from "@/lib/platform/errors"
import { isApexOrigin, isAllowedBrowserOrigin } from "@/lib/tenant/domain"

export function requestOrigin(req: import("express").Request): {
  protocol: string
  host: string
} {
  const e = env()
  const forwardedProto = e.TRUST_PROXY
    ? req.get("x-forwarded-proto")?.split(",")[0]?.trim().toLowerCase()
    : undefined
  const proto = forwardedProto || req.protocol
  const forwardedHost = e.TRUST_PROXY
    ? req.get("x-forwarded-host")?.split(",")[0]?.trim().toLowerCase()
    : undefined
  return {
    protocol: proto,
    host: (forwardedHost || req.get("host") || "").toLowerCase(),
  }
}

/**
 * Same-origin guard for cookie-authenticated mutations.
 *
 * Cross-tenant subdomains are deliberately not trusted: a request from
 * tenant A must never be able to mutate tenant B with tenant B's cookie.
 */
export function assertSameOrigin(req: import("express").Request): void {
  const site = req.get("sec-fetch-site")
  if (site === "same-origin") return

  const origin = req.get("origin")
  if (!origin) {
    throw new AppError(
      "FORBIDDEN",
      "Missing Origin header on a state-changing request.",
    )
  }

  let url: URL
  try {
    url = new URL(origin)
  } catch {
    throw new AppError("FORBIDDEN", "Invalid Origin header.")
  }

  const expected = requestOrigin(req)
  const sameHost =
    url.protocol === `${expected.protocol}:` && url.host === expected.host
  if (sameHost) return

  const e = env()
  const explicit = [...e.corsOrigins, ...e.trustedOrigins].map((item) =>
    item.toLowerCase(),
  )
  if (explicit.includes(url.origin.toLowerCase())) return

  throw new AppError("FORBIDDEN", "Cross-origin request rejected.")
}

export function assertApexOrigin(req: import("express").Request): void {
  const origin = req.get("origin")
  if (!isApexOrigin(origin)) {
    throw new AppError(
      "FORBIDDEN",
      "This endpoint only accepts requests from the apex workspace page.",
    )
  }
}

export function assertBrowserOrigin(
  origin: string | null | undefined,
  allowed: readonly string[] = [],
): boolean {
  return isAllowedBrowserOrigin(origin, allowed)
}
