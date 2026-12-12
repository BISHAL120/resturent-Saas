/**
 * Tenant ↔ host helpers. Pure functions so they are safe to import from
 * middleware, controllers and tests.
 *
 * Every tenant is served from `{slug}.{ROOT_DOMAIN}`:
 *   dev:  acme.localhost:4000
 *   prod: acme.example.com
 *
 * `ROOT_DOMAIN` is the public apex host, including the port when one is used.
 */
import "dotenv/config"

export const ROOT_DOMAIN =
  process.env.ROOT_DOMAIN?.trim().replace(/\/+$/, "") || "localhost:4000"

export const TENANT_HEADER = "x-tenant-slug"

export const RESERVED_SLUGS = new Set([
  "www", "app", "api", "admin", "auth", "dashboard", "docs", "help",
  "mail", "manager", "kitchen", "waiter", "static", "assets", "cdn",
  "status", "billing", "support", "blog", "login", "register", "store",
])

export const SLUG_PATTERN = /^[a-z0-9](?:[a-z0-9-]{1,38}[a-z0-9])$/

export type SlugCheck = { ok: true } | { ok: false; reason: string }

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

export function hostWithoutPort(host: string): string {
  return stripPort(host)
}

/** Extract a tenant slug from a Host header, or null for the apex/www. */
export function tenantSlugFromHost(host: string | null | undefined): string | null {
  if (!host) return null
  const hostname = stripPort(host)
  const root = stripPort(ROOT_DOMAIN)
  if (hostname === root || !hostname.endsWith(`.${root}`)) return null

  const sub = hostname.slice(0, -(root.length + 1))
  if (!sub || sub === "www" || sub.includes(".")) return null
  return sub
}

export function isApexHost(host: string | null | undefined): boolean {
  if (!host) return false
  const root = stripPort(ROOT_DOMAIN)
  const hostname = stripPort(host)
  return hostname === root || hostname === `www.${root}`
}

function protocol(): "http" | "https" {
  const root = stripPort(ROOT_DOMAIN)
  return root === "localhost" || root.endsWith(".localhost") ? "http" : "https"
}

export function apexUrl(path = "/"): string {
  return `${protocol()}://${ROOT_DOMAIN}${path}`
}

export function tenantUrl(slug: string, path = "/"): string {
  return `${protocol()}://${slug}.${ROOT_DOMAIN}${path}`
}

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

/** Browser origins that may receive a session cookie. */
export function isAllowedBrowserOrigin(
  origin: string | null | undefined,
  extraOrigins: readonly string[] = [],
): boolean {
  if (!origin) return true

  let url: URL
  try {
    url = new URL(origin)
  } catch {
    return false
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") return false

  const root = ROOT_DOMAIN.toLowerCase()
  const host = url.host.toLowerCase()
  if (extraOrigins.map((item) => item.toLowerCase()).includes(url.origin.toLowerCase())) {
    return true
  }
  return host === root || host.endsWith(`.${root}`)
}

/** Strict apex-origin check for workspace creation. */
export function isApexOrigin(origin: string | null | undefined): boolean {
  if (!origin) return false
  try {
    const candidate = new URL(origin)
    const apex = new URL(apexUrl("/"))
    return (
      candidate.protocol === apex.protocol &&
      (candidate.host === apex.host || candidate.host === `www.${apex.host}`)
    )
  } catch {
    return false
  }
}
