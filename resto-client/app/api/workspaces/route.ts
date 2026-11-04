import { createHash, randomUUID } from "node:crypto"

import { Prisma } from "@prisma/client"
import { headers } from "next/headers"
import { NextResponse, type NextRequest } from "next/server"

import { auth } from "@/lib/auth"
import { ORGANIZATION_LIMIT, TRIAL_DAYS } from "@/lib/plans"
import { prisma } from "@/lib/prisma"
import { Role } from "@/lib/rbac"
import {
  isApexOrigin,
  tenantUrl,
  validateSlug,
} from "@/lib/tenant/domain"
import {
  WORKSPACE_BODY_LIMIT_BYTES,
  workspaceSchema,
} from "@/lib/workspaces/schema"

// Prisma and node:crypto require the Node.js runtime.
export const runtime = "nodejs"
export const dynamic = "force-dynamic"

// Rate limiting is intentionally delegated to Vercel Firewall or a
// third-party service. Process memory is not shared between serverless
// instances, so an in-memory limiter would be misleading.

class WorkspaceLimitError extends Error {
  constructor() {
    super("Organization limit reached")
    this.name = "WorkspaceLimitError"
  }
}

function requestIdFor(req: NextRequest): string {
  return (
    req.headers.get("x-request-id")?.trim() ||
    req.headers.get("x-vercel-id")?.trim() ||
    randomUUID()
  )
}

function baseHeaders(requestId: string): HeadersInit {
  return {
    "cache-control": "no-store",
    vary: "Origin",
    "x-request-id": requestId,
  }
}

function ok<T>(data: T, requestId: string, status = 200): NextResponse {
  return NextResponse.json(
    { success: true, data },
    { status, headers: baseHeaders(requestId) },
  )
}

function fail(
  code: string,
  message: string,
  status: number,
  requestId: string,
  details?: Record<string, unknown>,
): NextResponse {
  return NextResponse.json(
    {
      success: false,
      error: {
        code,
        message,
        ...(details ? { details } : {}),
      },
    },
    {
      status,
      headers: baseHeaders(requestId),
    },
  )
}

function clientIp(req: NextRequest): string {
  const forwarded = req.headers.get("x-forwarded-for")
  return (
    forwarded?.split(",")[0]?.trim() ||
    req.headers.get("x-real-ip")?.trim() ||
    "unknown"
  )
}

function hashIp(ip: string): string {
  return createHash("sha256").update(ip).digest("hex").slice(0, 16)
}

function redactEmail(value: string): string {
  return value.replace(
    /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi,
    "[redacted-email]",
  )
}

function prismaErrorCode(error: unknown): string | undefined {
  if (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    typeof (error as { code?: unknown }).code === "string"
  ) {
    return (error as { code: string }).code
  }
  return undefined
}

function uniqueTargets(error: unknown): string[] {
  if (prismaErrorCode(error) !== "P2002") return []
  if (typeof error !== "object" || error === null || !("meta" in error)) return []

  const target = (error as { meta?: { target?: unknown } }).meta?.target
  if (Array.isArray(target)) return target.map(String)
  if (typeof target === "string") return [target]
  return []
}

function workspacePayload(
  workspace: { id: string; name: string; slug: string },
  trialEndsAt: string | null,
) {
  return {
    id: workspace.id,
    name: workspace.name,
    slug: workspace.slug,
    workspaceUrl: tenantUrl(workspace.slug, "/"),
    loginUrl: tenantUrl(workspace.slug, "/login?next=/admin"),
    trialEndsAt,
  }
}

async function tryGenerateOneTimeToken(
  requestHeaders: Awaited<ReturnType<typeof headers>>,
): Promise<string | null> {
  try {
    const result = await auth.api.generateOneTimeToken({
      headers: requestHeaders,
    })
    return result?.token ?? null
  } catch {
    // A new signup may not have a readable session yet. The client falls
    // back to the normal tenant login page.
    return null
  }
}

export async function POST(req: NextRequest) {
  const requestId = requestIdFor(req)
  let createdUserId: string | null = null
  let workspaceCreated = false

  try {
    // This route is state-changing and relies on a same-site session cookie.
    // Only the apex page that renders the form may call it.
    if (!isApexOrigin(req.headers.get("origin"))) {
      return fail(
        "FORBIDDEN",
        "This endpoint only accepts requests from the workspace creation page.",
        403,
        requestId,
      )
    }

    const contentType = req.headers
      .get("content-type")
      ?.split(";")[0]
      ?.trim()
      .toLowerCase()
    if (contentType !== "application/json") {
      return fail(
        "UNSUPPORTED_MEDIA_TYPE",
        "Content-Type must be application/json.",
        415,
        requestId,
      )
    }

    const ip = clientIp(req)

    const contentLength = Number(req.headers.get("content-length") ?? "0")
    if (
      Number.isFinite(contentLength) &&
      contentLength > WORKSPACE_BODY_LIMIT_BYTES
    ) {
      return fail(
        "PAYLOAD_TOO_LARGE",
        "Request body is too large.",
        413,
        requestId,
      )
    }

    let rawBody: string
    try {
      rawBody = await req.text()
    } catch {
      return fail(
        "INVALID_BODY",
        "Could not read the request body.",
        400,
        requestId,
      )
    }

    if (Buffer.byteLength(rawBody, "utf8") > WORKSPACE_BODY_LIMIT_BYTES) {
      return fail(
        "PAYLOAD_TOO_LARGE",
        "Request body is too large.",
        413,
        requestId,
      )
    }

    let json: unknown
    try {
      json = JSON.parse(rawBody)
    } catch {
      return fail(
        "INVALID_JSON",
        "Request body must be valid JSON.",
        400,
        requestId,
      )
    }

    const parsed = workspaceSchema.safeParse(json)
    if (!parsed.success) {
      const fields = Object.fromEntries(
        parsed.error.issues.map((issue) => [
          issue.path.join(".") || "form",
          issue.message,
        ]),
      )
      return fail(
        "VALIDATION_ERROR",
        "Please check the highlighted fields.",
        400,
        requestId,
        { fields },
      )
    }

    const data = parsed.data

    const slugCheck = validateSlug(data.slug)
    if (!slugCheck.ok) {
      return fail(
        "INVALID_SLUG",
        slugCheck.reason,
        400,
        requestId,
        { fields: { slug: slugCheck.reason } },
      )
    }

    const requestHeaders = await headers()
    const session = await auth.api.getSession({ headers: requestHeaders })
    const sessionUserId = session?.user?.id ?? null

    // Do not reveal slug availability to a caller who has neither a session
    // nor credentials. They must authenticate before any lookup.
    if (!sessionUserId && (!data.email || !data.password)) {
      return fail(
        "AUTH_REQUIRED",
        "Sign in or provide an email and password to create a workspace.",
        401,
        requestId,
      )
    }

    // Check the slug before creating a user so a slug conflict cannot leave
    // an orphan account behind.
    const existing = await prisma.organization.findUnique({
      where: { slug: data.slug },
      select: {
        id: true,
        name: true,
        slug: true,
        ownerId: true,
        deletedAt: true,
        subscriptions: {
          orderBy: { createdAt: "desc" },
          take: 1,
          select: { plan: true, status: true, trialEnd: true },
        },
      },
    })

    if (existing) {
      // Same-owner retry: return the existing workspace instead of a
      // misleading 409. A different owner never learns whether it exists.
      if (
        sessionUserId &&
        existing.ownerId === sessionUserId &&
        !existing.deletedAt
      ) {
        try {
          await auth.api.setActiveOrganization({
            body: { organizationId: existing.id },
            headers: requestHeaders,
          })
        } catch {
          // Non-blocking: the client can still sign in on the tenant host.
        }

        const oneTimeToken = await tryGenerateOneTimeToken(requestHeaders)
        return ok(
          {
            created: false,
            workspace: workspacePayload(
              existing,
              existing.subscriptions[0]?.trialEnd?.toISOString() ?? null,
            ),
            oneTimeToken,
          },
          requestId,
        )
      }

      return fail(
        "SUBDOMAIN_UNAVAILABLE",
        "That workspace URL is unavailable.",
        409,
        requestId,
      )
    }

    let ownerId = sessionUserId

    if (!ownerId) {
      if (!data.email || !data.password) {
        return fail(
          "AUTH_REQUIRED",
          "Sign in or provide an email and password to create a workspace.",
          401,
          requestId,
        )
      }

      const existingUser = await prisma.user.findUnique({
        where: { email: data.email },
        select: { id: true },
      })
      if (existingUser) {
        return fail(
          "ACCOUNT_EXISTS",
          "We couldn't create this workspace. If this email belongs to an account, sign in first.",
          409,
          requestId,
        )
      }

      const signUp = await auth.api.signUpEmail({
        body: {
          email: data.email,
          password: data.password,
          name: data.userName ?? data.name,
        },
        headers: req.headers,
      })

      if (!signUp?.user?.id) {
        return fail(
          "SIGNUP_FAILED",
          "Could not create the owner account.",
          500,
          requestId,
        )
      }

      ownerId = signUp.user.id
      createdUserId = ownerId
    }

    const trialStart = new Date()
    const trialEnd = new Date(
      trialStart.getTime() + TRIAL_DAYS * 24 * 60 * 60 * 1000,
    )

    const org = await prisma.$transaction(
      async (tx) => {
        // Keep these sequential: a serverless interactive transaction should
        // not issue concurrent queries over the same connection.
        const membershipCount = await tx.member.count({
          where: { userId: ownerId },
        })
        const ownedCount = await tx.organization.count({
          where: { ownerId },
        })
        if (Math.max(membershipCount, ownedCount) >= ORGANIZATION_LIMIT) {
          throw new WorkspaceLimitError()
        }

        const created = await tx.organization.create({
          data: {
            name: data.name,
            slug: data.slug,
            status: "active",
            ownerId,
          },
        })

        await tx.member.create({
          data: {
            id: randomUUID(),
            organizationId: created.id,
            userId: ownerId,
            isActive: true,
            role: "owner",
            roles: [Role.Admin],
          },
        })

        await tx.subscription.create({
          data: {
            referenceId: created.id,
            plan: data.plan,
            status: "trialing",
            trialStart,
            trialEnd,
            periodStart: trialStart,
            periodEnd: trialEnd,
          },
        })

        return created
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    )

    workspaceCreated = true
    // The account is now attached to a durable workspace. Never delete it
    // from the catch block after this point.
    createdUserId = null

    if (sessionUserId) {
      try {
        await auth.api.setActiveOrganization({
          body: { organizationId: org.id },
          headers: requestHeaders,
        })
      } catch {
        // Non-blocking: the tenant login page sets the active organization.
      }
    }

    const oneTimeToken = await tryGenerateOneTimeToken(requestHeaders)

    console.info("[workspaces] created", {
      requestId,
      workspaceId: org.id,
      ownerId,
      slug: org.slug,
      plan: data.plan,
      ipHash: hashIp(ip),
    })

    return ok(
      {
        created: true,
        workspace: workspacePayload(org, trialEnd.toISOString()),
        oneTimeToken,
      },
      requestId,
      201,
    )
  } catch (error) {
    // Compensating cleanup: a user is created before the workspace
    // transaction. If that transaction fails, remove the orphan account so
    // the same email can retry.
    if (createdUserId && !workspaceCreated) {
      await prisma.user
        .delete({ where: { id: createdUserId } })
        .catch((cleanupError) => {
          console.error("[workspaces] orphan cleanup failed", {
            requestId,
            code: prismaErrorCode(cleanupError),
          })
        })
    }

    if (
      error instanceof WorkspaceLimitError ||
      (error instanceof Error && error.message === "Organization limit reached")
    ) {
      return fail(
        "ORGANIZATION_LIMIT_REACHED",
        `This account has reached the ${ORGANIZATION_LIMIT}-workspace limit.`,
        409,
        requestId,
      )
    }

    const code = prismaErrorCode(error)
    console.error("[workspaces] create failed", {
      requestId,
      code,
      message:
        error instanceof Error
          ? redactEmail(error.message)
          : "Unknown error",
    })

    if (code === "P2002") {
      const targets = uniqueTargets(error)
      if (
        targets.some(
          (target) => target.includes("slug") || target.includes("Organization"),
        )
      ) {
        return fail(
          "SUBDOMAIN_UNAVAILABLE",
          "That workspace URL is unavailable.",
          409,
          requestId,
        )
      }
      if (
        targets.some(
          (target) => target.includes("email") || target.includes("User"),
        )
      ) {
        return fail(
          "ACCOUNT_EXISTS",
          "An account with that email already exists. Sign in first.",
          409,
          requestId,
        )
      }
      return fail(
        "CONFLICT",
        "The workspace could not be created because a unique value is already in use.",
        409,
        requestId,
      )
    }

    if (code === "P2034") {
      return fail(
        "CONFLICT_RETRY",
        "The workspace could not be created because of a concurrent change. Try again.",
        409,
        requestId,
      )
    }

    if (code === "P2028") {
      return fail(
        "SERVICE_UNAVAILABLE",
        "The workspace could not be created in time. Please try again.",
        503,
        requestId,
      )
    }

    return fail(
      "INTERNAL_ERROR",
      "Failed to create workspace.",
      500,
      requestId,
    )
  }
}
