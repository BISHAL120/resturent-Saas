import { NextResponse } from "next/server"

import { auth } from "@/lib/auth"
import {
  apexUrl,
  safeNextPath,
  tenantSlugFromHost,
  tenantUrl,
} from "@/lib/tenant/domain"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

/**
 * Clear the host session before sending the user back to sign in.
 *
 * Tenant guards redirect here when the session is bound to another
 * workspace. Doing the sign-out in a route handler avoids a client-side
 * race where the user could reach a protected page before the cookie was
 * cleared.
 */
export async function GET(request: Request) {
  const site = request.headers.get("sec-fetch-site")
  if (site && site !== "same-origin" && site !== "none") {
    return new NextResponse("Forbidden", { status: 403 })
  }

  const requestUrl = new URL(request.url)
  const next = safeNextPath(requestUrl.searchParams.get("next"))
  const slug = tenantSlugFromHost(request.headers.get("host"))
  const target = new URL(slug ? tenantUrl(slug, "/login") : apexUrl("/sign-in"))
  if (slug) target.searchParams.set("switch", "1")
  if (next) target.searchParams.set("next", next)

  const signedOut = await auth.api.signOut({
    headers: request.headers,
    asResponse: true,
  })

  const response = NextResponse.redirect(target)
  const cookies =
    signedOut.headers.getSetCookie?.() ??
    (signedOut.headers.get("set-cookie")
      ? [signedOut.headers.get("set-cookie") as string]
      : [])
  for (const cookie of cookies) {
    response.headers.append("set-cookie", cookie)
  }
  return response
}
