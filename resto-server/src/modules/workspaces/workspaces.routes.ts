import { createHash, randomUUID } from "node:crypto"

import { Prisma } from "@prisma/client"
import { Router, type Request, type Response as ExpressResponse } from "express"
import express from "express"
import { fromNodeHeaders } from "better-auth/node"

import { logger } from "@/core/logging/logger"
import { requestIdOf } from "@/core/http/request-context"
import { auth } from "@/lib/auth"
import { ORGANIZATION_LIMIT } from "@/lib/plans"
import {
  graceDaysFor,
  normalizePlanKey,
  trialDaysFor,
} from "@/modules/billing/plans"
import { addDays } from "@/modules/billing/periods"
import { prisma } from "@/lib/prisma"
import { Role } from "@/lib/rbac"
import {
  getSetCookies,
  withCookies,
} from "@/lib/platform/cookies"
import {
  isApexOrigin,
  tenantUrl,
  validateSlug,
} from "@/lib/tenant/domain"

import {
  WORKSPACE_BODY_LIMIT_BYTES,
  workspaceSchema,
} from "./workspace.schema"

class WorkspaceLimitError extends Error {
  constructor() {
    super("Organization limit reached")
    this.name = "WorkspaceLimitError"
  }
}

function fail(
  res: ExpressResponse,
  status: number,
  code: string,
  message: string,
  requestId: string,
  details?: Record<string, unknown>,
): void {
  res.status(status).json({
    success: false,
    error: { code, message, ...(details ? { details } : {}) },
    requestId,
  })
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

function hashIp(ip: string): string {
  return createHash("sha256").update(ip).digest("hex").slice(0, 16)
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

async function tryGenerateOneTimeToken(headers: Headers): Promise<string | null> {
  try {
    const result = await auth.api.generateOneTimeToken({ headers })
    return result?.token ?? null
  } catch {
    return null
  }
}

async function createWorkspace(req: Request, res: ExpressResponse): Promise<void> {
  const requestId = requestIdOf(req)
  let createdUserId: string | null = null
  let workspaceCreated = false
  let responseCookies: string[] = []

  try {
    if (!isApexOrigin(req.get("origin"))) {
      fail(
        res,
        403,
        "FORBIDDEN",
        "This endpoint only accepts requests from the workspace creation page.",
        requestId,
      )
      return
    }

    const contentType = req.get("content-type")?.split(";")[0]?.trim().toLowerCase()
    if (contentType !== "application/json" && !contentType?.endsWith("+json")) {
      fail(res, 415, "UNSUPPORTED_MEDIA_TYPE", "Content-Type must be application/json.", requestId)
      return
    }

    const contentLength = Number(req.get("content-length") ?? "0")
    if (Number.isFinite(contentLength) && contentLength > WORKSPACE_BODY_LIMIT_BYTES) {
      fail(res, 413, "PAYLOAD_TOO_LARGE", "Request body is too large.", requestId)
      return
    }

    if (!Buffer.isBuffer(req.body)) {
      fail(res, 400, "INVALID_BODY", "Could not read the request body.", requestId)
      return
    }
    if (req.body.byteLength > WORKSPACE_BODY_LIMIT_BYTES) {
      fail(res, 413, "PAYLOAD_TOO_LARGE", "Request body is too large.", requestId)
      return
    }

    let json: unknown
    try {
      json = JSON.parse(req.body.toString("utf8"))
    } catch {
      fail(res, 400, "INVALID_JSON", "Request body must be valid JSON.", requestId)
      return
    }

    const parsed = workspaceSchema.safeParse(json)
    if (!parsed.success) {
      const fields = Object.fromEntries(
        parsed.error.issues.map((issue) => [
          issue.path.join(".") || "form",
          issue.message,
        ]),
      )
      fail(res, 400, "VALIDATION_ERROR", "Please check the highlighted fields.", requestId, {
        fields,
      })
      return
    }

    const data = parsed.data
    const slugCheck = validateSlug(data.slug)
    if (!slugCheck.ok) {
      fail(res, 400, "INVALID_SLUG", slugCheck.reason, requestId, {
        fields: { slug: slugCheck.reason },
      })
      return
    }

    const headers = fromNodeHeaders(req.headers)
    let session: Awaited<ReturnType<typeof auth.api.getSession>> = null
    try {
      session = await auth.api.getSession({ headers })
    } catch {
      session = null
    }
    const sessionUserId = session?.user?.id ?? null

    if (!sessionUserId && (!data.email || !data.password)) {
      fail(
        res,
        401,
        "AUTH_REQUIRED",
        "Sign in or provide an email and password to create a workspace.",
        requestId,
      )
      return
    }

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
          select: { planKey: true, status: true, trialEndsAt: true },
        },
      },
    })

    let authHeaders = headers

    if (existing) {
      if (sessionUserId && existing.ownerId === sessionUserId && !existing.deletedAt) {
        const oneTimeToken = await tryGenerateOneTimeToken(headers)
        res.status(200).json({
          success: true,
          data: {
            created: false,
            workspace: workspacePayload(
              existing,
              existing.subscriptions[0]?.trialEndsAt?.toISOString() ?? null,
            ),
            oneTimeToken,
          },
          requestId,
        })
        return
      }

      fail(
        res,
        409,
        "SUBDOMAIN_UNAVAILABLE",
        "That workspace URL is unavailable.",
        requestId,
      )
      return
    }

    let ownerId = sessionUserId

    if (!ownerId) {
      if (!data.email || !data.password) {
        fail(
          res,
          401,
          "AUTH_REQUIRED",
          "Sign in or provide an email and password to create a workspace.",
          requestId,
        )
        return
      }

      const existingUser = await prisma.user.findUnique({
        where: { email: data.email },
        select: { id: true },
      })
      if (existingUser) {
        fail(
          res,
          409,
          "ACCOUNT_EXISTS",
          "We couldn't create this workspace. If this email belongs to an account, sign in first.",
          requestId,
        )
        return
      }

      const signUpResponse = (await auth.api.signUpEmail({
        body: {
          email: data.email,
          password: data.password,
          name: data.userName ?? data.name,
        },
        headers,
        asResponse: true,
      })) as unknown as Response
      responseCookies = getSetCookies(signUpResponse.headers)
      authHeaders = withCookies(headers, responseCookies)

      const created = await prisma.user.findUnique({
        where: { email: data.email },
        select: { id: true },
      })
      if (!signUpResponse.ok || !created) {
        fail(res, 500, "SIGNUP_FAILED", "Could not create the owner account.", requestId)
        return
      }
      ownerId = created.id
      createdUserId = ownerId
    }

    const trialStart = new Date()
    const planKey = normalizePlanKey(data.plan)
    const trialEnd = addDays(trialStart, trialDaysFor(planKey))
    const graceEndsAt = addDays(trialEnd, graceDaysFor(planKey))

    const org = await prisma.$transaction(
      async (tx) => {
        const membershipCount = await tx.member.count({
          where: { userId: ownerId! },
        })
        const ownedCount = await tx.organization.count({
          where: { ownerId: ownerId! },
        })
        if (Math.max(membershipCount, ownedCount) >= ORGANIZATION_LIMIT) {
          throw new WorkspaceLimitError()
        }

        const created = await tx.organization.create({
          data: {
            name: data.name,
            slug: data.slug,
            status: "active",
            ownerId: ownerId!,
          },
        })

        await tx.member.create({
          data: {
            id: randomUUID(),
            organizationId: created.id,
            userId: ownerId!,
            isActive: true,
            roles: [Role.Admin],
          },
        })

        await tx.subscription.create({
          data: {
            organizationId: created.id,
            planKey,
            interval: "monthly",
            status: "trial",
            trialEndsAt: trialEnd,
            currentPeriodStart: trialStart,
            currentPeriodEnd: trialEnd,
            graceEndsAt,
          },
        })

        return created
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    )

    workspaceCreated = true
    createdUserId = null

    // The account only gets its session cookie once the workspace exists.
    for (const cookie of responseCookies) {
      res.append("set-cookie", cookie)
    }

    const oneTimeToken = await tryGenerateOneTimeToken(authHeaders)

    logger.info(
      {
        requestId,
        workspaceId: org.id,
        ownerId,
        slug: org.slug,
        plan: data.plan,
        ipHash: hashIp(req.ip ?? "unknown"),
      },
      "workspace created",
    )

    res.status(201).json({
      success: true,
      data: {
        created: true,
        workspace: workspacePayload(org, trialEnd.toISOString()),
        oneTimeToken,
      },
      requestId,
    })
  } catch (error) {
    if (createdUserId && !workspaceCreated) {
      await prisma.user.delete({ where: { id: createdUserId } }).catch((cleanupError) => {
        logger.error({ requestId, code: prismaErrorCode(cleanupError) }, "orphan cleanup failed")
      })
    }

    if (error instanceof WorkspaceLimitError) {
      fail(
        res,
        409,
        "ORGANIZATION_LIMIT_REACHED",
        `This account has reached the ${ORGANIZATION_LIMIT}-workspace limit.`,
        requestId,
      )
      return
    }

    const code = prismaErrorCode(error)
    logger.error(
      { requestId, code, message: error instanceof Error ? error.message : "Unknown error" },
      "workspace creation failed",
    )

    if (code === "P2002") {
      const targets = uniqueTargets(error)
      if (targets.some((target) => target.includes("slug") || target.includes("Organization"))) {
        fail(res, 409, "SUBDOMAIN_UNAVAILABLE", "That workspace URL is unavailable.", requestId)
        return
      }
      if (targets.some((target) => target.includes("email") || target.includes("User"))) {
        fail(res, 409, "ACCOUNT_EXISTS", "An account with that email already exists. Sign in first.", requestId)
        return
      }
      fail(res, 409, "CONFLICT", "A unique value is already in use.", requestId)
      return
    }

    if (code === "P2034") {
      fail(res, 409, "CONFLICT_RETRY", "The workspace could not be created because of a concurrent change. Try again.", requestId)
      return
    }

    if (code === "P2028") {
      fail(res, 503, "SERVICE_UNAVAILABLE", "The workspace could not be created in time. Please try again.", requestId)
      return
    }

    fail(res, 500, "INTERNAL_ERROR", "Failed to create workspace.", requestId)
  }
}

export const workspaceRouter = Router()

workspaceRouter.post(
  "/",
  express.raw({
    type: ["application/json", "application/*+json"],
    limit: WORKSPACE_BODY_LIMIT_BYTES,
  }),
  createWorkspace,
)
