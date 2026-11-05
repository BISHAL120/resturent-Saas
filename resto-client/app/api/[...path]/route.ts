import { NextResponse, type NextRequest } from "next/server"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

const FORWARD_HEADERS = [
  "cookie",
  "origin",
  "sec-fetch-site",
  "content-type",
  "accept",
  "user-agent",
  "idempotency-key",
  "x-order-token",
  "x-request-id",
  "x-tenant-slug",
]

function error(message: string, status: number) {
  return NextResponse.json(
    { success: false, error: { code: "UPSTREAM_UNAVAILABLE", message } },
    { status },
  )
}

async function proxy(request: NextRequest): Promise<NextResponse> {
  const configuredBase = process.env.EXPRESS_API_URL
  if (!configuredBase) {
    return error("EXPRESS_API_URL is not configured.", 503)
  }

  let base: URL
  try {
    base = new URL(configuredBase)
  } catch {
    return error("EXPRESS_API_URL is invalid.", 503)
  }
  const basePrefix = base.origin + base.pathname.replace(/\/+$/, "")
  const pathname = request.nextUrl.pathname
  if (
    !pathname.startsWith("/api/") ||
    pathname.split("/").some((part) => part === "." || part === "..")
  ) {
    return error("Invalid API path.", 400)
  }

  const target = new URL(basePrefix + pathname)
  target.search = request.nextUrl.search

  const headers = new Headers()
  for (const key of FORWARD_HEADERS) {
    const value = request.headers.get(key)
    if (value) headers.set(key, value)
  }
  if (process.env.EXPRESS_PROXY_SECRET) {
    headers.set("x-proxy-secret", process.env.EXPRESS_PROXY_SECRET)
  }

  const host = request.headers.get("host")
  if (host) headers.set("x-forwarded-host", host)
  headers.set("x-forwarded-proto", request.nextUrl.protocol.replace(":", ""))

  const method = request.method.toUpperCase()
  let body: ArrayBuffer | undefined
  if (!["GET", "HEAD", "OPTIONS"].includes(method)) {
    const contentLength = Number(request.headers.get("content-length") ?? "0")
    if (Number.isFinite(contentLength) && contentLength > 1_000_000) {
      return error("Request body is too large.", 413)
    }
    const buffer = await request.arrayBuffer()
    if (buffer.byteLength > 1_000_000) {
      return error("Request body is too large.", 413)
    }
    if (buffer.byteLength > 0) body = buffer
  }

  let upstream: Response
  try {
    upstream = await fetch(target, {
      method,
      headers,
      body,
      cache: "no-store",
      redirect: "manual",
    })
  } catch {
    return error("The API server is unavailable.", 502)
  }

  const responseHeaders = new Headers(upstream.headers)
  for (const hop of [
    "content-encoding",
    "content-length",
    "connection",
    "keep-alive",
    "proxy-authenticate",
    "proxy-authorization",
    "te",
    "trailer",
    "transfer-encoding",
    "upgrade",
  ]) {
    responseHeaders.delete(hop)
  }
  const cookies = upstream.headers.getSetCookie?.() ?? []
  responseHeaders.delete("set-cookie")
  for (const cookie of cookies) {
    responseHeaders.append("set-cookie", cookie)
  }

  return new NextResponse(upstream.body, {
    status: upstream.status,
    statusText: upstream.statusText,
    headers: responseHeaders,
  })
}

export {
  proxy as GET,
  proxy as POST,
  proxy as PUT,
  proxy as PATCH,
  proxy as DELETE,
  proxy as HEAD,
  proxy as OPTIONS,
}
