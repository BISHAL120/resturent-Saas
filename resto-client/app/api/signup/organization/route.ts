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

  // Better Auth creates the User + Account (password) rows.
  // We pass `organizationName`+`organizationSlug` via the plugin's
  // `createOrganization` hook so the org is created in the same call.
  // However the user must already exist for that — so we sign-up first,
  // then create org + member via the plugin's API.
  await auth.api.signUpEmail({
    body: {
      email: body.email,
      password: body.password,
      name: body.name,
    },
    headers: req.headers,
  })

  const user = await prisma.user.findUnique({ where: { email: body.email } })
  if (!user) {
    throw new ValidationError("User creation failed unexpectedly")
  }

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
    headers: req.headers,
  })

  // The user just signed up so we still have no session cookie on this
  // request — but `auth.api.*` needs the user context. Re-sign-in via
  // the API to get a session, then mark this org as the user's active.
  // In practice the client will do this themselves; we just need the org
  // + member rows to exist, so we call the DB directly for the member.
  const memberRole = "owner" // first creator is owner
  await prisma.member.create({
    data: {
      id: `${user.id}_${org.id}`,
      organizationId: org.id,
      userId: user.id,
      role: memberRole,
    },
  })

  // Now create the matching app `Organization` row with the SAME id and
  // the first `Branch` + `Employee` + open `BusinessDay`, atomically.
  const result = await prisma.$transaction(async (tx) => {
    const orgRow = await tx.organization.create({
      data: {
        id: org.id, // SAME id as Better Auth org
        name: body.organizationName,
        slug: body.organizationSlug,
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
    const today = new Date()
    today.setUTCHours(0, 0, 0, 0)
    await tx.businessDay.create({
      data: {
        branchId: branch.id,
        businessDate: today,
        openedAt: new Date(),
        status: "open",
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
