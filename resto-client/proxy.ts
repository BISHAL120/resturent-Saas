/**
 * Next.js 16+ `proxy.ts` — edge-side route protection.
 *
 * Runs on every matched request before the page/route handler. Uses
 * Better Auth's `getSessionCookie` which only inspects the cookie
 * existence (no DB call, no JWT verify) — fast and Edge-runtime safe.
 *
 * Full session validation happens server-side inside `withTenant` (see
 * `app/api/_shared/tenant-guard.ts`).
 *
 * Matched paths:
 *   /dashboard/*   — staff/admin UI
 *   /admin/*       — platform admin UI
 *
 * API routes are NOT matched here — they're protected by `withTenant`
 * inside each handler. This proxy only guards pages.
 */
import { getSessionCookie } from "better-auth/cookies"
import { NextResponse, type NextRequest } from "next/server"

const PROTECTED_PREFIXES = ["/dashboard", "/admin"]
const SIGN_IN_PATH = "/sign-in"

// Must match `advanced.cookiePrefix` in `lib/auth.ts`. BA's
// `getSessionCookie` defaults to "better-auth" if we don't tell it
// otherwise — so without this, our `rmp.session_token` cookie would
// never be recognized at the edge and every authed request would 307.
const COOKIE_PREFIX = "rmp"

export function proxy(request: NextRequest): NextResponse {
  const { pathname } = request.nextUrl

  // Only guard protected prefixes. Everything else passes through.
  const isProtected = PROTECTED_PREFIXES.some(
    (p) => pathname === p || pathname.startsWith(`${p}/`),
  )
  if (!isProtected) {
    return NextResponse.next()
  }

  // Fast edge check — does the session cookie exist?
  const sessionCookie = getSessionCookie(request, { cookiePrefix: COOKIE_PREFIX })
  if (!sessionCookie) {
    const url = request.nextUrl.clone()
    url.pathname = SIGN_IN_PATH
    url.searchParams.set("next", pathname)
    return NextResponse.redirect(url)
  }

  // Cookie exists → let it through. The actual session is validated by
  // `withTenant` on the server for any data-touching action.
  return NextResponse.next()
}

export const config = {
  matcher: [
    // Exclude Next internals, static assets, and /api/auth (Better Auth's
    // own catch-all — it has its own checks).
    "/((?!_next/static|_next/image|favicon.ico|api/auth|.*\\..*).*)",
  ],
}
