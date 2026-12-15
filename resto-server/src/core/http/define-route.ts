import { Prisma } from "@prisma/client"
import type { NextFunction, Request, Response } from "express"

import { logger } from "@/core/logging/logger"
import { contextFor, clientIp } from "@/core/http/request-context"
import { resolveApiContext, type ApiContext } from "@/lib/platform/auth"
import { AppError, isAppError } from "@/lib/platform/errors"
import { takeToken } from "@/lib/platform/rate-limit"
import { assertSameOrigin } from "@/core/security/origin"
import type { Contract, SchemaLike } from "@/core/http/contract"

export type ControllerInput<TBody, TQuery, TParams> = {
  ctx: ApiContext
  body: TBody
  query: TQuery
  params: TParams
  request: Request
  response: Response
  requestId: string
  ip: string
}

export type Controller<TBody = unknown, TQuery = unknown, TParams = unknown> = (
  input: ControllerInput<TBody, TQuery, TParams>,
) => Promise<unknown>

export const registeredRouteKeys = new Set<string>()

function parseWithSchema<T>(
  schema: SchemaLike<T>,
  value: unknown,
  label: string,
): T {
  const parsed = schema.safeParse(value)
  if (parsed.success) return parsed.data

  const fields: Record<string, string> = {}
  for (const issue of parsed.error.issues) {
    const path = issue.path.map(String).join(".") || label
    fields[path] = issue.message
  }
  throw new AppError(
    "VALIDATION_ERROR",
    "Please check the submitted fields.",
    { fields },
  )
}

function applyRateLimit(
  req: Request,
  contract: Contract,
  requestId: string,
  ip: string,
): void {
  if (!contract.rateLimit) return
  const key = `${contract.method} ${contract.path} ${ip}`
  const result = takeToken(key, contract.rateLimit.limit, contract.rateLimit.windowMs)
  if (!result.ok) {
    throw new AppError("RATE_LIMITED", "Too many requests. Please slow down.", {
      retryAfterSeconds: result.retryAfterSeconds,
      requestId,
    })
  }
}

function baseHeaders(requestId: string): Record<string, string> {
  return {
    "cache-control": "no-store",
    vary: "Origin",
    "x-request-id": requestId,
  }
}

export function defineRoute<
  TBody = unknown,
  TQuery = unknown,
  TParams = unknown,
>(
  contract: Contract<TBody, TQuery, TParams>,
  controller: Controller<TBody, TQuery, TParams>,
) {
  registeredRouteKeys.add(`${contract.method} ${contract.path}`)
  return async function route(
    req: Request,
    res: Response,
    _next: NextFunction,
  ): Promise<void> {
    const context = contextFor(req)
    const requestId = context.requestId
    try {
      if (!["GET", "HEAD", "OPTIONS"].includes(contract.method)) {
        assertSameOrigin(req)
      }
      applyRateLimit(req, contract as Contract, requestId, clientIp(req))

      const ctx = await resolveApiContext(
        {
          headers: context.headers,
          tenantSlug: context.tenantSlug,
          method: req.method,
          path: new URL(req.originalUrl, "http://internal").pathname,
        },
        contract.auth,
      )

      const url = new URL(req.originalUrl, "http://internal")
      const query = contract.query
        ? parseWithSchema(
            contract.query,
            Object.fromEntries(url.searchParams),
            "query",
          )
        : ({} as TQuery)

      const params = contract.params
        ? parseWithSchema(contract.params, req.params, "params")
        : (req.params as TParams)

      let body = req.body as TBody
      if (contract.body) {
        const contentType = req.get("content-type")?.split(";")[0]?.trim().toLowerCase()
        if (
          contentType !== "application/json" &&
          !contentType?.endsWith("+json")
        ) {
          throw new AppError(
            "UNSUPPORTED_MEDIA_TYPE",
            "Content-Type must be application/json.",
          )
        }
        body = parseWithSchema(contract.body, req.body, "body")
      }

      const result = await controller({
        ctx,
        body,
        query,
        params,
        request: req,
        response: res,
        requestId,
        ip: clientIp(req),
      })

      // Controllers that stream a non-JSON body (CSV exports) own the
      // response; do not wrap it in the JSON envelope afterwards.
      if (res.headersSent) return

      res
        .status(contract.successStatus ?? 200)
        .set(baseHeaders(requestId))
        .json({ success: true, data: result ?? null })
    } catch (error) {
      sendError(res, error, requestId)
    }
  }
}

export function sendError(
  res: Response,
  error: unknown,
  requestId: string,
): void {
  if (res.headersSent) {
    logger.error({ requestId, error }, "response already sent")
    return
  }

  if (isAppError(error)) {
    const headers = baseHeaders(requestId)
    const retryAfter = error.details?.["retryAfterSeconds"]
    if (typeof retryAfter === "number") {
      headers["retry-after"] = String(retryAfter)
    }
    res.status(error.status).set(headers).json({
      success: false,
      error: {
        code: error.code,
        message: error.message,
        ...(error.details ? { details: error.details } : {}),
      },
    })
    return
  }

  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    const mapped =
      error.code === "P2002"
        ? new AppError("DUPLICATE", "That record already exists.")
        : error.code === "P2025"
          ? new AppError("NOT_FOUND", "Record not found.")
          : error.code === "P2034"
            ? new AppError(
                "STATE_CONFLICT",
                "The record changed concurrently. Please retry.",
              )
            : null
    if (mapped) {
      sendError(res, mapped, requestId)
      return
    }
  }

  if (error instanceof SyntaxError) {
    sendError(
      res,
      new AppError("VALIDATION_ERROR", "Request body must be valid JSON."),
      requestId,
    )
    return
  }

  if (
    typeof error === "object" &&
    error !== null &&
    "type" in error &&
    (error as { type?: unknown }).type === "entity.too.large"
  ) {
    sendError(
      res,
      new AppError("PAYLOAD_TOO_LARGE", "Request body is too large."),
      requestId,
    )
    return
  }

  logger.error(
    {
      requestId,
      error:
        error instanceof Error
          ? { name: error.name, message: error.message, stack: error.stack }
          : String(error),
    },
    "unhandled request error",
  )

  res
    .status(500)
    .set(baseHeaders(requestId))
    .json({
      success: false,
      error: { code: "INTERNAL", message: "Something went wrong." },
    })
}

export function expressErrorHandler(
  error: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction,
): void {
  const requestId =
    res.getHeader("x-request-id")?.toString() || "unknown"
  sendError(res, error, requestId)
}
