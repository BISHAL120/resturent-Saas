/**
 * One route wrapper for every /api/v1 endpoint.
 *
 * Responsibilities, in order: request id, CSRF origin check, rate limit,
 * tenant/auth resolution, schema validation, handler call, envelope, and
 * error mapping. Handlers contain business calls only.
 */
import { randomUUID } from "node:crypto"

import { Prisma } from "@prisma/client"
import { NextResponse } from "next/server"

import {
  resolveApiContext,
  type ApiContext,
  type AuthRequirement,
} from "./auth"
import { AppError, isAppError, type ErrorCode } from "./errors"
import { takeToken } from "./rate-limit"

export type HttpMethod = "GET" | "POST" | "PATCH" | "PUT" | "DELETE"

export const MAX_BODY_BYTES = 64 * 1024

type SafeParseResult<T> =
  | { success: true; data: T }
  | {
      success: false
      error: { issues: ReadonlyArray<{ path: ReadonlyArray<PropertyKey>; message: string }> }
    }

/** Structural schema type so contracts stay free of server imports. */
export type SchemaLike<T> = { safeParse: (value: unknown) => SafeParseResult<T> }

export type Contract<TBody = unknown, TQuery = unknown, TParams = unknown> = {
  method: HttpMethod
  path: string
  summary: string
  auth: AuthRequirement
  body?: SchemaLike<TBody>
  query?: SchemaLike<TQuery>
  params?: SchemaLike<TParams>
  successStatus?: number
  rateLimit?: { limit: number; windowMs: number }
  errors?: readonly ErrorCode[]
}

export type HandlerInput<TBody, TQuery, TParams> = {
  ctx: ApiContext
  body: TBody
  query: TQuery
  params: TParams
  request: Request
  requestId: string
}

export type RouteHandlerFn = (
  request: Request,
  context?: { params: Promise<unknown> },
) => Promise<Response>

export type RouteContext = {
  params: Promise<Record<string, string | string[]>>
}

export function defineRoute<TBody = unknown, TQuery = unknown, TParams = unknown>(
  contract: Contract<TBody, TQuery, TParams>,
  handler: (input: HandlerInput<TBody, TQuery, TParams>) => Promise<unknown>,
): RouteHandlerFn {
  const declaredRoles = contract.auth.kind === "roles" ? contract.auth.roles : null
  const authRequirement: AuthRequirement =
    declaredRoles === null ? contract.auth : { kind: "roles", roles: declaredRoles }

  return async function route(request, context) {
    const requestId =
      request.headers.get("x-request-id")?.trim() ||
      request.headers.get("x-vercel-id")?.trim() ||
      randomUUID()

    try {
      const method = request.method.toUpperCase()
      if (!["GET", "HEAD", "OPTIONS"].includes(method)) {
        assertSameOrigin(request)
      }

      if (contract.rateLimit) {
        assertRateLimit(request, contract, requestId)
      }

      const ctx = await resolveApiContext(request, authRequirement)
      const url = new URL(request.url)

      const query = contract.query
        ? parseWithSchema(contract.query, Object.fromEntries(url.searchParams), "query")
        : ({} as TQuery)

      const rawParams = context ? await context.params : {}
      const params = contract.params
        ? parseWithSchema(contract.params, rawParams, "params")
        : (rawParams as TParams)

      const body = contract.body
        ? await readJsonBody(request, contract.body)
        : (undefined as TBody)

      const result = await handler({
        ctx,
        body,
        query,
        params,
        request,
        requestId,
      })

      return NextResponse.json(
        { success: true, data: result ?? null },
        { status: contract.successStatus ?? 200, headers: baseHeaders(requestId) },
      )
    } catch (error) {
      return errorResponse(error, requestId)
    }
  }
}

/** Same-origin guard for cookie-authenticated mutations. */
export function assertSameOrigin(request: Request): void {
  const site = request.headers.get("sec-fetch-site")
  if (site === "same-origin") return

  const origin = request.headers.get("origin")
  if (!origin) {
    throw new AppError(
      "FORBIDDEN",
      "Missing Origin header on a state-changing request.",
    )
  }

  let originUrl: URL
  try {
    originUrl = new URL(origin)
  } catch {
    throw new AppError("FORBIDDEN", "Invalid Origin header.")
  }

  const requestUrl = new URL(request.url)
  const forwardedHost = request.headers
    .get("x-forwarded-host")
    ?.split(",")[0]
    ?.trim()
  const forwardedProto = request.headers
    .get("x-forwarded-proto")
    ?.split(",")[0]
    ?.trim()
  const host = forwardedHost || requestUrl.host
  const protocol = forwardedProto ? forwardedProto + ":" : requestUrl.protocol

  if (originUrl.protocol !== protocol || originUrl.host !== host) {
    throw new AppError("FORBIDDEN", "Cross-origin request rejected.")
  }
}

/** Parse a value with a schema, reporting field-level errors. */
export function parseWithSchema<T>(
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

async function readJsonBody<T>(
  request: Request,
  schema: SchemaLike<T>,
): Promise<T> {
  const contentType = request.headers.get("content-type")?.split(";")[0]?.trim().toLowerCase()
  if (
    contentType !== "application/json" &&
    !contentType?.endsWith("+json")
  ) {
    throw new AppError(
      "UNSUPPORTED_MEDIA_TYPE",
      "Content-Type must be application/json.",
    )
  }

  const length = Number(request.headers.get("content-length") ?? "0")
  if (Number.isFinite(length) && length > MAX_BODY_BYTES) {
    throw new AppError("PAYLOAD_TOO_LARGE", "Request body is too large.")
  }

  const raw = await request.text()
  if (Buffer.byteLength(raw, "utf8") > MAX_BODY_BYTES) {
    throw new AppError("PAYLOAD_TOO_LARGE", "Request body is too large.")
  }

  let json: unknown
  try {
    json = JSON.parse(raw)
  } catch {
    throw new AppError("VALIDATION_ERROR", "Request body must be valid JSON.")
  }

  return parseWithSchema(schema, json, "body")
}

function assertRateLimit(
  request: Request,
  contract: Contract<unknown, unknown, unknown>,
  requestId: string,
): void {
  const limit = contract.rateLimit
  if (!limit) return
  const ip = clientIp(request)
  const key = contract.method + " " + contract.path + " " + ip
  const result = takeToken(key, limit.limit, limit.windowMs)
  if (!result.ok) {
    throw new AppError("RATE_LIMITED", "Too many requests. Please slow down.", {
      retryAfterSeconds: result.retryAfterSeconds,
      requestId,
    })
  }
}

export function clientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for")
  const first = forwarded?.split(",")[0]?.trim()
  return (
    first ||
    request.headers.get("x-real-ip")?.trim() ||
    "unknown"
  )
}

function baseHeaders(requestId: string): HeadersInit {
  return {
    "cache-control": "no-store",
    vary: "Origin",
    "x-request-id": requestId,
  }
}

function errorResponse(error: unknown, requestId: string): Response {
  if (isAppError(error)) {
    const headers: Record<string, string> = {
      ...(baseHeaders(requestId) as Record<string, string>),
    }
    const retryAfter = error.details?.["retryAfterSeconds"]
    if (typeof retryAfter === "number") {
      headers["retry-after"] = String(retryAfter)
    }
    return NextResponse.json(
      {
        success: false,
        error: {
          code: error.code,
          message: error.message,
          ...(error.details ? { details: error.details } : {}),
        },
      },
      { status: error.status, headers },
    )
  }

  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    if (error.code === "P2002") {
      const mapped = new AppError("DUPLICATE", "That record already exists.")
      return errorResponse(mapped, requestId)
    }
    if (error.code === "P2025") {
      const mapped = new AppError("NOT_FOUND", "Record not found.")
      return errorResponse(mapped, requestId)
    }
    if (error.code === "P2034") {
      const mapped = new AppError(
        "STATE_CONFLICT",
        "The record changed concurrently. Please retry.",
      )
      return errorResponse(mapped, requestId)
    }
  }

  console.error(
    JSON.stringify({
      level: "error",
      scope: "api",
      requestId,
      message: error instanceof Error ? error.message : String(error),
      stack: error instanceof Error ? error.stack : undefined,
    }),
  )

  const internal = new AppError("INTERNAL", "Something went wrong.")
  return NextResponse.json(
    {
      success: false,
      error: { code: internal.code, message: internal.message },
    },
    { status: internal.status, headers: baseHeaders(requestId) },
  )
}
