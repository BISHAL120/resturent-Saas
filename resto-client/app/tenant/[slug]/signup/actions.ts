"use server"

import { randomUUID } from "node:crypto"
import { hashPassword } from "better-auth/crypto"
import { z } from "zod"

import { prisma } from "@/lib/prisma"
import { isRoleName, Role, type RoleName } from "@/lib/rbac"

const signupSchema = z.object({
  slug: z.string().min(1),
  name: z.string().trim().min(1).max(100),
  email: z.string().trim().email(),
  password: z.string().min(8).max(128),
  initialRole: z.string().optional(),
})

/**
 * Roles a visitor may pick for themselves. Admin/Manager grant access to
 * management surfaces, so they must be assigned by an existing Admin in
 * the workspace settings — never self-declared.
 */
const SELF_ASSIGNABLE_ROLES: readonly RoleName[] = [Role.Waiter, Role.Kitchen]

export async function registerWorkspaceStaffAction(formData: {
  slug: string
  name: string
  email: string
  password: string
  initialRole?: string
}) {
  const parsed = signupSchema.safeParse(formData)
  if (!parsed.success) {
    throw new Error(parsed.error.issues[0]?.message ?? "Invalid signup details")
  }

  const { slug, name, email: rawEmail, password } = parsed.data
  const email = rawEmail.toLowerCase()

  const requestedRole: RoleName = isRoleName(parsed.data.initialRole)
    ? parsed.data.initialRole
    : Role.Waiter

  if (!SELF_ASSIGNABLE_ROLES.includes(requestedRole)) {
    throw new Error(
      "That role can't be self-assigned. An Admin must grant Manager/Admin access.",
    )
  }

  const org = await prisma.organization.findUnique({
    where: { slug: slug.toLowerCase() },
  })
  if (!org || org.status !== "active") {
    throw new Error("Workspace not found")
  }

  const existingUser = await prisma.user.findUnique({ where: { email } })
  if (existingUser) {
    const existingMember = await prisma.member.findUnique({
      where: { organizationId_userId: { organizationId: org.id, userId: existingUser.id } },
    })
    if (existingMember) {
      throw new Error("You are already registered in this workspace. Please sign in.")
    }

    // Never attach an existing account to a workspace from this public form:
    // the submitted email is unverified, so auto-linking would let anyone add
    // any email address to any workspace. Staff with existing accounts must
    // sign in and be added by a workspace Admin.
    throw new Error(
      "An account with this email already exists. Please sign in, then ask a workspace Admin to add you.",
    )
  }

  const hashedPassword = await hashPassword(password)

  await prisma.$transaction(async (tx) => {
    const user = await tx.user.create({
      data: {
        id: randomUUID(),
        name,
        email,
        emailVerified: true,
      },
    })

    await tx.account.create({
      data: {
        id: randomUUID(),
        accountId: user.id,
        providerId: "credential",
        userId: user.id,
        password: hashedPassword,
      },
    })

    await tx.member.create({
      data: {
        id: randomUUID(),
        organizationId: org.id,
        userId: user.id,
        isActive: false,
        role: "member",
        roles: [requestedRole],
      },
    })
  })

  return { success: true }
}
