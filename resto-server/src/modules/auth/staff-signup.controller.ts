import { randomUUID } from "node:crypto"

import { fromNodeHeaders } from "better-auth/node"

import { defineRoute } from "@/core/http/define-route"
import { auth } from "@/lib/auth"
import { MEMBERSHIP_LIMIT } from "@/lib/plans"
import { prisma } from "@/lib/prisma"
import { recordAudit } from "@/lib/platform/audit"
import { applyAuthCookies } from "@/lib/platform/cookies"
import { AppError } from "@/lib/platform/errors"

import { staffSignupContract } from "./staff-signup.contracts"

export const staffSignupController = defineRoute(
  staffSignupContract,
  async ({ ctx, body, request, response, requestId }) => {
    if (ctx.user) {
      throw new AppError("FORBIDDEN", "Sign out before creating a staff account.")
    }

    const memberCount = await prisma.member.count({
      where: { organizationId: ctx.tenant.id },
    })
    if (memberCount >= MEMBERSHIP_LIMIT) {
      throw new AppError(
        "STATE_CONFLICT",
        "This workspace has reached its member limit.",
      )
    }

    const existing = await prisma.user.findUnique({
      where: { email: body.email },
      select: { id: true },
    })
    if (existing) {
      throw new AppError(
        "DUPLICATE",
        "An account with that email already exists. Sign in instead.",
      )
    }

    const signUpResponse = (await auth.api.signUpEmail({
      body: {
        email: body.email,
        password: body.password,
        name: body.name,
      },
      headers: fromNodeHeaders(request.headers),
      asResponse: true,
    })) as unknown as Response

    applyAuthCookies(response, signUpResponse.headers)

    const created = await prisma.user.findUnique({
      where: { email: body.email },
      select: { id: true },
    })
    if (!signUpResponse.ok || !created) {
      throw new AppError("INTERNAL", "Could not create the staff account.")
    }

    try {
      const member = await prisma.$transaction(async (tx) => {
        const createdMember = await tx.member.create({
          data: {
            id: randomUUID(),
            organizationId: ctx.tenant.id,
            userId: created.id,
            isActive: false,
            roles: [body.role],
          },
          select: { id: true, roles: true, isActive: true },
        })

        await recordAudit(tx, {
          organizationId: ctx.tenant.id,
          actorId: null,
          actorRole: "Guest",
          action: "member.signup.requested",
          entityType: "Member",
          entityId: createdMember.id,
          after: {
            userId: created.id,
            roles: createdMember.roles,
            isActive: createdMember.isActive,
          },
          requestId,
        })

        return createdMember
      })

      return {
        memberId: member.id,
        status: "pending",
        isActive: member.isActive,
        roles: member.roles,
      }
    } catch (error) {
      await prisma.user.delete({ where: { id: created.id } }).catch(() => undefined)
      throw error
    }
  },
)
