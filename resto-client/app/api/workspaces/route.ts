import { randomUUID } from "node:crypto"
import { headers } from "next/headers"
import { NextResponse, type NextRequest } from "next/server"
import { z } from "zod"

import { auth } from "@/lib/auth"
import { TRIAL_DAYS } from "@/lib/plans"
import { prisma } from "@/lib/prisma"
import { Role } from "@/lib/rbac"
import { validateSlug, isAllowedOrigin, RESERVED_SLUGS } from "@/lib/tenant/domain"

const workspaceSchema = z.object({
  name: z.string().min(2).max(100),
  slug: z.string().min(3).max(40),
  plan: z.enum(["Starter", "Growth", "Pro"]),

  // Optional user details if registering while creating workspace
  email: z.string().email().optional(),
  password: z.string().min(8).max(128).optional(),
  userName: z.string().min(1).max(100).optional(),
})

export async function POST(req: NextRequest) {
  try {
    // Custom route — enforce the same origin policy as Better Auth's own
    // endpoints, or a third-party page could create accounts/tenants for a
    // signed-in user. Requests without an Origin header (non-browser
    // clients) pass through — they can't ride on a session cookie.
    if (!isAllowedOrigin(req.headers.get("origin"))) {
      return NextResponse.json({ message: "Forbidden" }, { status: 403 })
    }

    const json = await req.json()
    const parsed = workspaceSchema.safeParse(json)

    if (!parsed.success) {
      const issue = parsed.error.issues[0]
      const field = issue.path.join(".")

      return NextResponse.json(
        {
          message: field ? `${field}: ${issue.message}` : issue.message,
          // optional: all errors, for showing them under each input
          fields: Object.fromEntries(
            parsed.error.issues.map((i) => [i.path.join("."), i.message])
          ),
        },
        { status: 400 },
      )
    }

    const { name, slug: rawSlug, plan, password, userName } = parsed.data
    const slug = rawSlug.toLowerCase().trim()
    const email = parsed.data.email?.trim().toLowerCase()

    // 1. Validate slug formatting & reserved words
    const check = validateSlug(slug)
    if (!check.ok) {
      return NextResponse.json({ message: check.reason }, { status: 400 })
    }

    if (RESERVED_SLUGS.has(slug)) {
      return NextResponse.json({ message: "That subdomain is reserved." }, { status: 400 })
    }

    // 2. Check slug uniqueness in DB
    const existing = await prisma.organization.findUnique({ where: { slug } })
    if (existing) {
      return NextResponse.json(
        { message: "A workspace with that subdomain already exists." },
        { status: 409 },
      )
    }

    // 3. Resolve user
    const reqHeaders = await headers()
    const session = await auth.api.getSession({ headers: reqHeaders })
    let userId = session?.user?.id

    if (!userId) {
      if (!email || !password) {
        return NextResponse.json(
          { message: "Please sign in or provide email and password to create a workspace." },
          { status: 401 },
        )
      }

      // Check if user already exists
      const existingUser = await prisma.user.findUnique({ where: { email } })
      if (existingUser) {
        return NextResponse.json(
          { message: "An account with that email already exists. Please sign in first." },
          { status: 409 },
        )
      }

      // Create new user in Better Auth
      const signUpRes = await auth.api.signUpEmail({
        body: {
          email,
          password,
          name: userName || name,
        },
        headers: req.headers,
      })

      if (!signUpRes?.user?.id) {
        return NextResponse.json({ message: "Failed to create user account." }, { status: 500 })
      }

      userId = signUpRes.user.id
    }

    const ownerId = userId

    // 4. Create the tenant, its Admin member and the trial atomically — a
    // partial failure must not leave an unadministrable workspace behind.
    const org = await prisma.$transaction(async (tx) => {
      const created = await tx.organization.create({
        data: {
          name,
          slug,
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

      const trialStart = new Date()
      const trialEnd = new Date(
        trialStart.getTime() + TRIAL_DAYS * 24 * 60 * 60 * 1000,
      )

      await tx.subscription.create({
        data: {
          referenceId: created.id,
          plan,
          status: "trialing",
          trialStart,
          trialEnd,
          periodStart: trialStart,
          periodEnd: trialEnd,
        },
      })

      return created
    })

    return NextResponse.json({
      success: true,
      workspace: {
        id: org.id,
        name: org.name,
        slug: org.slug,
      },
    })
  } catch (error) {
    console.error("[workspaces] create failed:", error)
    if (
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      (error as { code?: unknown }).code === "P2002"
    ) {
      return NextResponse.json(
        { message: "A workspace with that subdomain already exists." },
        { status: 409 },
      )
    }
    return NextResponse.json(
      { message: "Failed to create workspace" },
      { status: 500 },
    )
  }
}
