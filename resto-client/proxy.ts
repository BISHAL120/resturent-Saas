/**
 * Next.js 16+ `proxy.ts` — Multi-Tenant Subdomain Routing & Security Rules.
 *
 * Rules:
 *  1. Main domain (yourapp.com / localhost:3000):
 *     - Renders (main) routes: landing page (/), /sign-in, /create-workspace.
 *     - Blocks direct access to /tenant/... (returns 404).
 *  2. Subdomain (acme.yourapp.com / acme.localhost:3000):
 *     - Rewrites transparently to /tenant/[slug]/...
 *     - acme.localhost:3000/       → /tenant/acme
 *     - acme.localhost:3000/login  → /tenant/acme/login
 *     - acme.localhost:3000/signup → /tenant/acme/signup
 *     - acme.localhost:3000/admin  → /tenant/acme/admin
 *     - acme.localhost:3000/manager→ /tenant/acme/manager
 *     - acme.localhost:3000/waiter → /tenant/acme/waiter
 *     - acme.localhost:3000/kitchen→ /tenant/acme/kitchen
 */
import { NextResponse, type NextRequest } from "next/server"
import { tenantSlugFromHost, TENANT_HEADER } from "@/lib/tenant/domain"

/** Static asset extensions that skip the tenant rewrite entirely. */
const STATIC_FILE_PATTERN =
  /\.(?:avif|bmp|css|csv|gif|ico|jpe?g|js|json|map|mjs|mp3|mp4|otf|pdf|png|svg|txt|webm|webp|woff2?|xml|zip)$/i

export async function proxy(request: NextRequest): Promise<NextResponse> {
  const { pathname } = request.nextUrl
  const host = request.headers.get("host")
  const tenantSlug = tenantSlugFromHost(host)

  // Request headers forwarded upstream to server components / actions. The
  // tenant header is rebuilt from the Host on every request so a
  // client-supplied copy can never survive.
  const requestHeaders = new Headers(request.headers)
  if (tenantSlug) {
    requestHeaders.set(TENANT_HEADER, tenantSlug)
  } else {
    requestHeaders.delete(TENANT_HEADER)
  }

  // 1. Rule 1: Block direct access to /tenant/... on the main domain. Runs
  // before the static-file pass-through so dotted paths can't slip past.
  if (!tenantSlug && (pathname === "/tenant" || pathname.startsWith("/tenant/"))) {
    return new NextResponse("Not Found", { status: 404 })
  }

  // 2. Pass through static files, Next.js internals, and API routes directly
  if (
    pathname.startsWith("/_next") ||
    pathname.startsWith("/api") ||
    STATIC_FILE_PATTERN.test(pathname)
  ) {
    return NextResponse.next({ request: { headers: requestHeaders } })
  }

  // 3. Subdomain request (e.g. acme.localhost:3000 or acme.yourapp.com)
  if (tenantSlug) {
    const rewritePath = `/tenant/${tenantSlug}${pathname === "/" ? "" : pathname}`
    const rewriteUrl = new URL(rewritePath, request.url)
    return NextResponse.rewrite(rewriteUrl, {
      request: { headers: requestHeaders },
    })
  }

  // 4. Main domain request: convenient aliases
  if (pathname === "/login") {
    return NextResponse.redirect(new URL("/sign-in", request.url))
  }
  if (pathname === "/register" || pathname === "/signup") {
    return NextResponse.redirect(new URL("/create-workspace", request.url))
  }

  return NextResponse.next({ request: { headers: requestHeaders } })
}
