/**
 * Platform-level route for provider webhooks and redirects.
 *
 * Unlike `defineRoute`, this bypasses tenant resolution, session auth and the
 * same-origin guard because providers call the platform host directly. It keeps
 * the contract-specific rate limit and the standard error envelope.
 */
import type { Request, Response } from "express"

import { registeredRouteKeys, sendError } from "@/core/http/define-route"
import { clientIp, requestIdOf } from "@/core/http/request-context"
import type { Contract } from "@/core/http/contract"
import { AppError } from "@/lib/platform/errors"
import { takeToken } from "@/lib/platform/rate-limit"

export type PlatformRouteInput = {
  request: Request
  response: Response
  requestId: string
  ip: string
}

export type PlatformHandler = (
  input: PlatformRouteInput,
) => Promise<unknown> | unknown

export function definePlatformRoute(
  contract: Contract,
  handler: PlatformHandler,
) {
  registeredRouteKeys.add(`${contract.method} ${contract.path}`)

  return async function route(
    request: Request,
    response: Response,
  ): Promise<void> {
    const requestId = requestIdOf(request)
    try {
      if (contract.rateLimit) {
        const result = takeToken(
          `${contract.method} ${contract.path} ${clientIp(request)}`,
          contract.rateLimit.limit,
          contract.rateLimit.windowMs,
        )
        if (!result.ok) {
          throw new AppError(
            "RATE_LIMITED",
            "Too many requests. Please slow down.",
            { retryAfterSeconds: result.retryAfterSeconds, requestId },
          )
        }
      }

      const data = await handler({
        request,
        response,
        requestId,
        ip: clientIp(request),
      })

      if (response.headersSent) return

      response
        .status(contract.successStatus ?? 200)
        .set("cache-control", "no-store")
        .set("x-request-id", requestId)
        .json({ success: true, data: data ?? null })
    } catch (error) {
      sendError(response, error, requestId)
    }
  }
}
