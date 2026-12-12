import { randomUUID, timingSafeEqual } from "node:crypto"

import type { Request } from "express"
import { fromNodeHeaders } from "better-auth/node"

import { env } from "@/config/env"
import { AppError } from "@/lib/platform/errors"
import {
  TENANT_HEADER,
  tenantSlugFromHost,
  validateSlug,
} from "@/lib/tenant/domain"

export type RequestContext = {
  requestId: string
  host: string | null
  tenantSlug: string | null
  headers: Headers
}

const REQUEST_ID = /^[a-zA-Z0-9._:-]{1,128}$/

export function requestIdFrom(req: Request): string {
  const raw =
    req.get("x-request-id")?.trim() ||
    req.get("x-vercel-id")?.trim() ||
    ""
  return REQUEST_ID.test(raw) ? raw : randomUUID()
}

export function requestIdOf(req: Request): string {
  const value = (req as Request & { requestId?: string }).requestId
  return value || requestIdFrom(req)
}

/**
 * This middleware attach the request id to the request object and response header.
 * @param req - Request object
 * @param res - Response object
 * @param next - Next function
 */
export function attachRequestId(
  req: Request,
  res: import("express").Response,
  next: import("express").NextFunction,
): void {
  const id = requestIdFrom(req)
  ;(req as Request & { requestId?: string }).requestId = id
  res.setHeader("x-request-id", id)
  next()
}

function safeEqual(a: string, b: string): boolean {
  const left = Buffer.from(a)
  const right = Buffer.from(b)
  if (left.length !== right.length) return false
  return timingSafeEqual(left, right)
}

function sanitizeHost(value: string | null | undefined): string | null {
  if (!value) return null
  const first = value.split(",")[0]?.trim().toLowerCase()
  if (!first) return null
  if (first.length > 255) return null
  if (/[\s/@\\]/.test(first)) return null
  return first.replace(/\.$/, "")
}

export function resolveHost(req: Request): string | null {
  const e = env()
  if (e.TRUST_PROXY) {
    const forwarded = sanitizeHost(req.get("x-forwarded-host"))
    if (forwarded) return forwarded
  }
  return sanitizeHost(req.get("host"))
}

export function resolveTenantSlug(req: Request): string | null {
  const e = env()
  const headerSlug = req.get(TENANT_HEADER)?.trim().toLowerCase()

  if (headerSlug) {
    if (!e.TRUST_TENANT_HEADER) return tenantSlugFromHost(resolveHost(req))

    const suppliedSecret = req.get("x-proxy-secret") ?? ""
    if (!e.TENANT_HEADER_SECRET || !safeEqual(suppliedSecret, e.TENANT_HEADER_SECRET)) {
      throw new AppError("FORBIDDEN", "Untrusted tenant routing header.")
    }
    const check = validateSlug(headerSlug)
    if (!check.ok) throw new AppError("TENANT_NOT_FOUND", "Workspace not found.")
    return headerSlug
  }

  return tenantSlugFromHost(resolveHost(req))
}

export function contextFor(req: Request): RequestContext {
  return {
    requestId: requestIdOf(req),
    host: resolveHost(req),
    tenantSlug: resolveTenantSlug(req),
    headers: fromNodeHeaders(req.headers),
  }
}

export function clientIp(req: Request): string {
  return req.ip || req.socket.remoteAddress || "unknown"
}
