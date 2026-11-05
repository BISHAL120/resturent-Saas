import "server-only"

import { headers as incomingHeaders } from "next/headers"

import { ApiClientError } from "@/lib/api/client"
import { tenantSlugFromHost } from "@/lib/tenant/domain"

type FetchInit = Omit<RequestInit, "body"> & {
  json?: unknown
  body?: BodyInit
}

type Envelope<T> =
  | { success: true; data: T }
  | { success: false; error: { code: string; message: string; details?: unknown } }

/**
 * Server-side calls to the Express API. The browser always uses the same
 * origin (`/api/*`) and the route handler proxies to Express; server
 * components use this helper so tenant headers and cookies are preserved.
 */
export async function expressFetch<T = unknown>(
  path: string,
  init: FetchInit = {},
): Promise<T> {
  const base = process.env.EXPRESS_API_URL?.replace(/\/+$/, "")
  if (!base) {
    throw new ApiClientError(
      503,
      "API_NOT_CONFIGURED",
      "EXPRESS_API_URL is not configured.",
    )
  }
  if (
    !path.startsWith("/api/") ||
    path.split("/").some((part) => part === "." || part === "..")
  ) {
    throw new ApiClientError(400, "INVALID_PATH", "Invalid API path.")
  }

  const incoming = await incomingHeaders()
  const host = incoming.get("host") ?? ""
  const proto =
    incoming.get("x-forwarded-proto")?.split(",")[0]?.trim() ||
    (host.startsWith("localhost") || host.startsWith("127.")
      ? "http"
      : "https")
  const tenant = incoming.get("x-tenant-slug") ?? tenantSlugFromHost(host)

  const headers = new Headers()
  const forward = [
    "cookie",
    "accept",
    "user-agent",
    "content-type",
    "origin",
    "sec-fetch-site",
    "idempotency-key",
    "x-order-token",
    "x-request-id",
  ]
  for (const key of forward) {
    const value = incoming.get(key)
    if (value) headers.set(key, value)
  }
  if (!headers.has("accept")) headers.set("accept", "application/json")
  if (host) {
    headers.set("x-forwarded-host", host)
    headers.set("x-forwarded-proto", proto)
  }
  if (tenant) headers.set("x-tenant-slug", tenant)
  if (process.env.EXPRESS_PROXY_SECRET) {
    headers.set("x-proxy-secret", process.env.EXPRESS_PROXY_SECRET)
  }
  if (!headers.has("origin") && host) {
    headers.set("origin", `${proto}://${host}`)
  }

  const { json, body, ...rest } = init
  if (json !== undefined) headers.set("content-type", "application/json")
  // Set-Cookie from Express is intentionally not copied into RSC/action
  // responses. Authentication cookies are written by the browser-facing
  // proxy route, where the response reaches the browser.
  const res = await fetch(`${base}${path}`, {
    ...rest,
    headers,
    body: json !== undefined ? JSON.stringify(json) : body,
    cache: "no-store",
    redirect: "manual",
  })

  if (res.status === 204) return undefined as T

  let payload: Envelope<T> | null = null
  try {
    payload = (await res.json()) as Envelope<T>
  } catch {
    throw new ApiClientError(
      res.status,
      "PARSE_ERROR",
      `Failed to parse response from ${path}`,
    )
  }

  if (payload?.success === true) return payload.data
  if (payload?.success === false) {
    throw new ApiClientError(
      res.status,
      payload.error.code,
      payload.error.message,
      payload.error.details,
    )
  }

  throw new ApiClientError(
    res.status,
    "HTTP_ERROR",
    `Request failed: ${res.status} ${res.statusText}`,
  )
}

export function expressGet<T = unknown>(
  path: string,
  init?: Omit<FetchInit, "method">,
): Promise<T> {
  return expressFetch<T>(path, { ...init, method: "GET" })
}

export function expressPost<T = unknown>(
  path: string,
  json?: unknown,
  init?: Omit<FetchInit, "method">,
): Promise<T> {
  return expressFetch<T>(path, { ...init, method: "POST", json })
}
