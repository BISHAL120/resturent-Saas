import type { Response } from "express"

export function getSetCookies(headers: Headers): string[] {
  const withMethod = headers as Headers & { getSetCookie?: () => string[] }
  if (typeof withMethod.getSetCookie === "function") {
    return withMethod.getSetCookie()
  }
  const single = headers.get("set-cookie")
  return single ? [single] : []
}

export function applyAuthCookies(res: Response, headers: Headers): string[] {
  const cookies = getSetCookies(headers)
  for (const cookie of cookies) {
    res.append("set-cookie", cookie)
  }
  return cookies
}

export function cookieHeaderFromSetCookies(cookies: readonly string[]): string {
  return cookies
    .map((cookie) => cookie.split(";")[0]?.trim())
    .filter(Boolean)
    .join("; ")
}

export function withCookies(headers: Headers, cookies: readonly string[]): Headers {
  const next = new Headers(headers)
  const cookie = cookieHeaderFromSetCookies(cookies)
  if (cookie) next.set("cookie", cookie)
  return next
}
