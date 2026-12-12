import type { Express, Request, Response } from "express"
import { toNodeHandler, fromNodeHeaders } from "better-auth/node"

import { env } from "@/config/env"
import { logger } from "@/core/logging/logger"
import { clientIp, resolveHost, requestIdOf } from "@/core/http/request-context"
import { auth } from "@/lib/auth"
import { applyAuthCookies } from "@/lib/platform/cookies"
import { takeToken } from "@/lib/platform/rate-limit"
import {
  apexUrl,
  safeNextPath,
  tenantSlugFromHost,
  tenantUrl,
} from "@/lib/tenant/domain"

const authHandler = toNodeHandler(auth)

function authError(res: Response, status: number, code: string, message: string): void {
  res.status(status).json({ error: { message, status, code } })
}

function forceSignOut(req: Request, res: Response): void {
  const site = req.get("sec-fetch-site")
  if (site && site !== "same-origin" && site !== "none") {
    res.status(403).send("Forbidden")
    return
  }

  const next = safeNextPath(typeof req.query.next === "string" ? req.query.next : null)
  const slug = tenantSlugFromHost(resolveHost(req))
  const target = new URL(slug ? tenantUrl(slug, "/login") : apexUrl("/sign-in"))
  if (slug) target.searchParams.set("switch", "1")
  if (next) target.searchParams.set("next", next)

  res.setHeader("cache-control", "no-store")
  void auth.api
    .signOut({
      headers: fromNodeHeaders(req.headers),
      asResponse: true,
    })
    .then((signedOut) => {
      applyAuthCookies(res, signedOut.headers)
    })
    .catch((error) => {
      logger.warn({ requestId: requestIdOf(req), error }, "force sign-out failed")
      // Best-effort clear for both secure and non-secure cookie names.
      res.clearCookie("rmp.session_token", { path: "/" })
      res.clearCookie("__Secure-rmp.session_token", { path: "/" })
    })
    .finally(() => {
      res.redirect(302, target.toString())
    })
}

function authRateLimit(req: Request, res: Response): boolean {
  const path = req.path.replace(/^\/api\/auth/, "")
  const limited =
    path === "/sign-in/email" ||
    path === "/sign-up/email" ||
    path.startsWith("/one-time-token/")
  if (!limited) return true

  const result = takeToken(
    `auth:${path}:${clientIp(req)}`,
    env().AUTH_RATE_LIMIT,
    60_000,
  )
  if (result.ok) return true

  res.setHeader("retry-after", String(result.retryAfterSeconds))
  authError(res, 429, "RATE_LIMITED", "Too many authentication attempts.")
  return false
}

export function mountAuthRoutes(app: Express): void {
  app.get("/api/auth/force-signout", forceSignOut)

  app.use((req, res, next) => {
    if (!req.path.startsWith("/api/auth/")) {
      next()
      return
    }

    if (!authRateLimit(req, res)) return
    void authHandler(req, res).catch(next)
  })
}
