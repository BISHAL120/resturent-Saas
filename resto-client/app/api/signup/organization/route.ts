/**
 * @module signup-organization
 * @path /api/signup/organization
 * @method POST
 * @summary Self-serve tenant onboarding — create user + organization + first branch + first employee in one transaction.
 *
 * Anonymous. Creates the full tenant bootstrap:
 *   1. Better Auth `User` (email + password).
 *   2. Better Auth `Organization` (same id flows to the app Organization).
 *   3. Better Auth `Member` (role = "owner").
 *   4. App `Organization` row (matched id).
 *   5. App `Branch` (the first branch of the new tenant).
 *   6. App `Employee` (the owner, linked by email).
 *   7. App `BusinessDay` opened for today (so finance flows immediately work).
 *
 * On success, the client should:
 *   - sign in via `POST /api/auth/sign-in/email`
 *   - then `POST /api/sessions/switch-organization` with the returned org id
 *
 * @body { email: string, password: string, name: string,
 *         organizationName: string, organizationSlug: string,
 *         branchName: string, branchSlug?: string, timezone?: string,
 *         currency?: string, baseCurrency?: string,
 *         taxRateBps?: number, serviceChargeBps?: number }
 *
 * @response 201 { success: true, data: { userId, organizationId, branchId, employeeId } }
 * @response 400 { success: false, error: { code: "VALIDATION_ERROR" } }
 * @response 409 { success: false, error: { code: "CONFLICT", message: "..." } }
 *
 * @example
 *   POST /api/signup/organization
 *   {
 *     "email": "owner@saffronandsalt.com",
 *     "password": "supersecret123",
 *     "name": "Aarav Khan",
 *     "organizationName": "Saffron & Salt",
 *     "organizationSlug": "saffron-and-salt",
 *     "branchName": "Downtown",
 *     "branchSlug": "downtown",
 *     "timezone": "Asia/Kolkata",
 *     "currency": "INR",
 *     "taxRateBps": 500,
 *     "serviceChargeBps": 1000
 *   }
 *
 * @since 2026-09-22
 */
import { z } from "zod"

import { auth } from "@/lib/auth"
import { prisma } from "@/lib/prisma"

import { ConflictError, ValidationError } from "../../_shared/errors"
import { ok, withApi } from "../../_shared/handler"
import { parseJson } from "../../_shared/validate"

const SLUG_RE = /^[a-z0-9-]+$/

const bodySchema = z.object({
  // User
  email: z.string().email().max(200),
  password: z.string().min(8).max(128),
  name: z.string().min(1).max(120),

  // Better Auth organization
  organizationName: z.string().min(1).max(200),
  organizationSlug: z
    .string()
    .min(1)
    .max(80)
    .regex(SLUG_RE, "slug must be lowercase alphanumeric + dashes"),

  // App Branch
  branchName: z.string().min(1).max(200),
  branchSlug: z
    .string()
    .min(1)
    .max(80)
    .regex(SLUG_RE, "slug must be lowercase alphanumeric + dashes")
    .optional(),

  // Defaults
  timezone: z.string().max(80).optional(),
  currency: z.string().length(3).optional(),
  baseCurrency: z.string().length(3).optional(),
  taxRateBps: z.number().int().min(0).max(10_000).optional(),
  serviceChargeBps: z.number().int().min(0).max(10_000).optional(),
})

export const POST = withApi(async (req) => {
  const body = await parseJson(req, bodySchema)

  // Preflight uniqueness checks so we fail fast with a clean CONFLICT
  // before invoking Better Auth.
  const [existingUser, existingOrg] = await Promise.all([
    prisma.user.findUnique({ where: { email: body.email } }),
    prisma.organization.findUnique({ where: { slug: body.organizationSlug } }),
  ])
  if (existingUser) {
    throw new ConflictError("An account with that email already exists")
  }
  if (existingOrg) {
    throw new ConflictError("Organization slug already in use")
  }

  // Better Auth creates the User + Account (password) + Session rows
  // and returns a Set-Cookie header on its response. We capture that
  // cookie so the subsequent `createOrganization` call can
  // authenticate as the freshly-signed-in user.
  const signUpRes = await auth.api.signUpEmail({
    body: {
      email: body.email,
      password: body.password,
      name: body.name,
    },
    headers: req.headers,
    asResponse: true,
  })

  const signUpSessionToken = extractSessionToken(signUpRes)
  if (!signUpSessionToken) {
    throw new ValidationError("Sign-up did not return a session")
  }

  const user = await prisma.user.findUnique({ where: { email: body.email } })
  if (!user) {
    throw new ValidationError("User creation failed unexpectedly")
  }

  // Re-use the captured session cookie for the org-creation call.
  // Better Auth's session cookie is `${cookiePrefix}.session_token` —
  // `cookiePrefix` defaults to `better-auth`, but ours is configured to
  // `rmp` in `lib/auth.ts`. We try both forms defensively so a config
  // change doesn't silently break sign-up.
  const sessionCookieName = `${SESSION_COOKIE_PREFIX}.session_token`
  const authedHeaders = new Headers(req.headers)
  authedHeaders.set("cookie", `${sessionCookieName}=${signUpSessionToken}`)

  // Create the Better Auth organization. The `metadata` field is reused
  // as the app Organization's metadata so both rows stay aligned.
  const metadata = {
    timezone: body.timezone ?? "UTC",
    defaultCurrency: body.baseCurrency ?? body.currency ?? "USD",
    branchName: body.branchName,
    branchSlug: body.branchSlug ?? body.organizationSlug,
    taxRateBps: body.taxRateBps ?? 0,
    serviceChargeBps: body.serviceChargeBps ?? 0,
  }

  const org = await auth.api.createOrganization({
    body: {
      name: body.organizationName,
      slug: body.organizationSlug,
      metadata,
    },
    headers: authedHeaders,
  })

  // Persist the freshly-created org as the user's active org. BA's
  // `createOrganization` plugin attempts to do this automatically, but
  // only when the session is fully resolved at request time — and the
  // manually-reattached session cookie in this flow doesn't always
  // satisfy BA's session middleware (especially with non-default
  // cookie prefixes). Setting it explicitly here makes onboarding
  // idempotent: every subsequent `(dashboard)` layout that calls
  // `requireOrg()` will succeed on the first try.
  await auth.api.setActiveOrganization({
    body: { organizationId: org.id },
    headers: authedHeaders,
  })

  // BA's createOrganization plugin also creates the Member row with the
  // creator role (we set `creatorRole: "owner"` in lib/auth.ts), so we
  // don't need to insert one ourselves.

  // Now create the matching app `Organization` row with the SAME id and
  // the first `Branch` + `Employee` + open `BusinessDay`, atomically.
  //
  // NOTE: The app's `Organization` model maps to the SAME Postgres table
  // as Better Auth's `Organization` (both `@@map("Organization")`) — see
  // prisma/schema.prisma for the merge rationale. So BA's createOrganization
  // call above already inserted the row with our id; here we `upsert` so
  // we can stamp our metadata fields (timezone, defaultCurrency) on top of
  // BA's row without colliding with its primary-key insert.
  const result = await prisma.$transaction(async (tx) => {
    const orgRow = await tx.organization.upsert({
      where: { id: org.id },
      create: {
        id: org.id, // SAME id as Better Auth org
        name: body.organizationName,
        slug: body.organizationSlug,
        timezone: metadata.timezone,
        defaultCurrency: metadata.defaultCurrency,
      },
      update: {
        // Only the fields BA doesn't know about — never overwrite BA-managed
        // columns (logo, members, invitations, etc.).
        timezone: metadata.timezone,
        defaultCurrency: metadata.defaultCurrency,
      },
    })

    const branch = await tx.branch.create({
      data: {
        organizationId: orgRow.id,
        name: body.branchName,
        slug: metadata.branchSlug,
        timezone: metadata.timezone,
        currency: metadata.defaultCurrency,
        taxRateBps: metadata.taxRateBps,
        serviceChargeBps: metadata.serviceChargeBps,
        status: "active",
        openStatus: "open",
      },
    })

    const employee = await tx.employee.create({
      data: {
        branchId: branch.id,
        employeeCode: `EMP-${Date.now().toString(36).toUpperCase()}`,
        displayName: body.name,
        email: body.email,
        status: "active",
        employmentType: "full_time",
        startDate: new Date(),
      },
    })

    // Open today's business day so finance flows work immediately.
    //
    // The BusinessDay.businessDate column is globally unique (one open
    // business day per calendar date across the whole platform — see
    // schema.prisma). That means a second signup on the same day could
    // collide; we treat the existing day as the canonical one and only
    // create one if today isn't already open somewhere.
    const today = new Date()
    today.setUTCHours(0, 0, 0, 0)
    await tx.businessDay.upsert({
      where: { businessDate: today },
      create: {
        branchId: branch.id,
        businessDate: today,
        openedAt: new Date(),
        status: "open",
      },
      update: {
        // An open business day already exists — leave it alone.
      },
    })

    return { organization: orgRow, branch, employee }
  })

  return ok(
    {
      userId: user.id,
      organizationId: result.organization.id,
      branchId: result.branch.id,
      employeeId: result.employee.id,
    },
    { status: 201 },
  )
})

// ────────────────────────────────────────────────────────────────────────
// Helpers
// ────────────────────────────────────────────────────────────────────────

/**
 * Cookie prefix must match `advanced.cookiePrefix` in `lib/auth.ts`.
 * Hard-coded here (rather than imported) because this route file runs
 * inside the Next.js route handler context, and pulling the full BA
 * instance would create a circular import surface.
 */
const SESSION_COOKIE_PREFIX = "rmp"

/**
 * Parse the `better-auth.session_token` cookie value out of a Better Auth
 * response. `Response.headers.getSetCookie()` returns every Set-Cookie
 * value (Node ≥ 18.14), which is what we need since BA may set multiple
 * cookies (session token + cookie-cache token) at once.
 *
 * Returns the raw cookie value (the session token string), or null if
 * no session cookie is present. The cookie value may need URL-decoding
 * by callers; we leave it raw because BA's session-token lookup handles
 * either form.
 */
function extractSessionToken(res: Response): string | null {
  // Node 18.14+ exposes `getSetCookie()`. Fall back to `get("set-cookie")`
  // (which can return multiple values comma-joined — slightly lossy) for
  // older runtimes.
  const setCookies =
    typeof res.headers.getSetCookie === "function"
      ? res.headers.getSetCookie()
      : (() => {
          const raw = res.headers.get("set-cookie")
          return raw ? [raw] : []
        })()

  const candidates = new Set<string>([
    `${SESSION_COOKIE_PREFIX}.session_token`,
    "better-auth.session_token", // BA default — fall back if prefix changes
  ])

  for (const cookie of setCookies) {
    const [pair] = cookie.split(";")
    const eqIdx = pair.indexOf("=")
    if (eqIdx < 0) continue
    const name = pair.slice(0, eqIdx).trim()
    if (!candidates.has(name)) continue
    const raw = pair.slice(eqIdx + 1).trim()
    if (!raw) continue
    // Strip surrounding quotes if BA serialized with them.
    return raw.startsWith('"') && raw.endsWith('"')
      ? raw.slice(1, -1)
      : decodeURIComponent(raw)
  }
  return null
}
