/**
 * Tenant ↔ host helpers. Pure functions (no Node/server imports) so they
 * run in `proxy.ts`, server code and the browser alike.
 *
 * Every tenant is served from `{slug}.{ROOT_DOMAIN}`:
 *   dev:  acme.localhost:3000   (browsers resolve *.localhost to 127.0.0.1)
 *   prod: acme.example.com
 *
 * `NEXT_PUBLIC_ROOT_DOMAIN` holds the apex host incl. port, e.g.
 * "localhost:3000" or "example.com".
 */

export const ROOT_DOMAIN =
  process.env.NEXT_PUBLIC_ROOT_DOMAIN?.trim() || "localhost:3000"

/** Header the proxy sets on every request; never trust a client-sent copy. */
export const TENANT_HEADER = "x-tenant-slug"

/** Subdomains a tenant can never claim. */
export const RESERVED_SLUGS = new Set([
  "www", "app", "api", "admin", "auth", "dashboard", "docs", "help",
  "mail", "manager", "kitchen", "waiter", "static", "assets", "cdn",
  "status", "billing", "support", "blog", "login", "register", "store",
])

export const SLUG_PATTERN = /^[a-z0-9](?:[a-z0-9-]{1,38}[a-z0-9])$/

export type SlugCheck = { ok: true } | { ok: false; reason: string }

/** Format + reserved-word validation (availability is checked in the DB). */
export function validateSlug(slug: string): SlugCheck {
  if (!SLUG_PATTERN.test(slug)) {
    return {
      ok: false,
      reason: "3–40 characters: lowercase letters, numbers and dashes; no leading/trailing dash.",
    }
  }
  if (RESERVED_SLUGS.has(slug)) {
    return { ok: false, reason: "That subdomain is reserved." }
  }
  return { ok: true }
}

/** "Saffron & Salt!" → "saffron-salt" */
export function slugify(input: string): string {
  return input
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40)
    .replace(/-+$/g, "")
}

function stripPort(host: string): string {
  return host.split(":")[0]!.toLowerCase()
}

/**
 * Extract the tenant slug from a Host header, or `null` for the apex
 * (and `www`). Hosts unrelated to ROOT_DOMAIN (e.g. a LAN IP) are treated
 * as apex so the marketing site still renders.
 */
export function tenantSlugFromHost(host: string | null | undefined): string | null {
  if (!host) return null
  const hostname = stripPort(host)
  const root = stripPort(ROOT_DOMAIN)
  if (hostname === root || !hostname.endsWith(`.${root}`)) return null

  const sub = hostname.slice(0, -(root.length + 1))
  if (!sub || sub === "www" || sub.includes(".")) return null
  return sub
}

function protocol(): "http" | "https" {
  const root = stripPort(ROOT_DOMAIN)
  return root === "localhost" || root.endsWith(".localhost") ? "http" : "https"
}

/** Absolute URL on the apex domain. */
export function apexUrl(path = "/"): string {
  return `${protocol()}://${ROOT_DOMAIN}${path}`
}

/** Absolute URL on a tenant subdomain. */
export function tenantUrl(slug: string, path = "/"): string {
  return `${protocol()}://${slug}.${ROOT_DOMAIN}${path}`
}

/** "acme.localhost:3000" — for display in forms. */
export function tenantHost(slug: string): string {
  return `${slug}.${ROOT_DOMAIN}`
}

/** Only allow same-origin relative paths as post-login destinations. */
export function safeNextPath(next: string | null | undefined): string | null {
  if (!next || !next.startsWith("/") || next.startsWith("//") || next.includes("\\")) {
    return null
  }
  return next
}

/**
 * Whether a browser request from `origin` may hit server-side auth routes.
 * Tenant subdomains of ROOT_DOMAIN are allowed, plus any localhost port
 * outside production (dev servers move ports easily). Requests without an
 * Origin header (curl, server-to-server) are allowed — they cannot ride
 * on a browser session cookie.
 */
export function isAllowedOrigin(origin: string | null | undefined): boolean {
  if (!origin) return true

  let host: string
  try {
    host = new URL(origin).host.toLowerCase()
  } catch {
    return false
  }

  const root = ROOT_DOMAIN.toLowerCase()
  if (host === root || host.endsWith(`.${root}`)) return true

  return (
    process.env.NODE_ENV !== "production" &&
    /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(host)
  )
}

/**
 * Strict origin check for the apex-only workspace creation route.
 *
 * A missing Origin and tenant subdomains are rejected. This keeps a
 * compromised tenant origin from driving a state-changing request with an
 * apex session cookie.
 */
export function isApexOrigin(origin: string | null | undefined): boolean {
  if (!origin) return false

  let candidate: URL
  try {
    candidate = new URL(origin)
  } catch {
    return false
  }

  if (process.env.NODE_ENV !== "production") {
    return /^http:\/\/(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(
      candidate.origin,
    )
  }

  const apex = new URL(apexUrl("/"))
  return (
    candidate.protocol === apex.protocol &&
    (candidate.host === apex.host || candidate.host === `www.${apex.host}`)
  )
}
