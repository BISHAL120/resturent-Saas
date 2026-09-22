/**
 * Server-side API helper.
 *
 * Lets server components / layouts fetch from `/api/*` routes in the same
 * process without going through HTTP. Calls the route handler functions
 * directly and unwraps the envelope.
 *
 * Use this in dashboard server components for instant first paint — the
 * handler runs in-process so there's no fetch overhead. Pair with
 * `requireOrg()` (which ensures the active org is set) and pass `branchId`
 * explicitly to handlers that need it.
 *
 * The signature intentionally mirrors `lib/api/client.ts` so we can swap
 * implementations without touching call sites.
 */
import "server-only"

import type { NextRequest } from "next/server"

import { ApiClientError } from "./client"

type Envelope<T> =
  | { success: true; data: T }
  | { success: false; error: { code: string; message: string; details?: unknown } }

/**
 * Read the response body from a route handler Response.
 */
async function readEnvelope<T>(res: Response): Promise<T> {
  if (res.status === 204) return undefined as T
  const json = (await res.json().catch(() => null)) as Envelope<T> | null
  if (!json) {
    throw new ApiClientError(
      res.status,
      "PARSE_ERROR",
      "Failed to parse response from internal route",
    )
  }
  if (json.success === true) return json.data
  if (json.success === false) {
    throw new ApiClientError(
      res.status,
      json.error.code,
      json.error.message,
      json.error.details,
    )
  }
  throw new ApiClientError(res.status, "BAD_SHAPE", "Unexpected envelope shape")
}

/**
 * Adapter: turn an in-process handler call into a typed fetch. We pretend
 * the call is a NextRequest so route handlers that read cookies / headers
 * work as designed.
 */
function asRequest(url: string): NextRequest {
  // Use absolute URL so URL parsing inside handlers works.
  return new Request(url, { headers: {} }) as unknown as NextRequest
}

/**
 * Type the returned data from a route handler. The handler signature is
 * `(req: NextRequest, ctx: { params }) => Promise<Response>`.
 */
type Handler = (
  req: NextRequest,
  ctx: { params: Promise<unknown> },
) => Promise<Response>

/**
 * Call a GET route handler with a query string and unwrap the envelope.
 */
export async function serverGet<T>(
  handler: Handler,
  path: string,
  query?: Record<string, string | number | undefined>,
): Promise<T> {
  const qs = query
    ? "?" +
      Object.entries(query)
        .filter(([, v]) => v !== undefined && v !== null && v !== "")
        .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(String(v))}`)
        .join("&")
    : ""
  const res = await handler(asRequest(path + qs), { params: Promise.resolve({}) })
  return readEnvelope<T>(res)
}

/**
 * Call a POST/PUT/PATCH/DELETE route handler with a JSON body.
 */
export async function serverPost<T>(
  handler: Handler,
  path: string,
  body?: unknown,
): Promise<T> {
  const req = new Request(path, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  }) as unknown as NextRequest
  const res = await handler(req, { params: Promise.resolve({}) })
  return readEnvelope<T>(res)
}
