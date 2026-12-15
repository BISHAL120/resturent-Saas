/**
 * Identity service: workspace settings and membership administration.
 * Every query is scoped by the caller's organizationId.
 */
import { randomUUID } from "node:crypto"

import { Prisma, type RoleType } from "@prisma/client"

import { prisma } from "@/lib/prisma"
import { MEMBERSHIP_LIMIT } from "@/lib/plans"
import { recordAudit } from "@/lib/platform/audit"
import type { ApiContext } from "@/lib/platform/auth"
import { AppError } from "@/lib/platform/errors"
import { normalizeRoles, type RoleName } from "@/lib/rbac"

import {
  countAdmins,
  countMembers,
  createInvitation,
  findLatestSubscription,
  deleteInvitation,
  findInvitation,
  findMember,
  findMemberByEmail,
  findMemberWithUser,
  findSettings,
  listMembers,
  listPendingInvitations,
  updateMemberState,
  updateSettings,
} from "./identity.repository"
import { invitationState, isRemovingAdmin } from "./identity.rules"

export type SettingsDto = {
  id: string
  name: string
  slug: string
  timezone: string
  defaultCurrency: "USD" | "BDT"
}

export type MemberDto = {
  id: string
  userId: string
  name: string
  email: string
  /** Deprecated compatibility field: `roles` is authoritative. */
  role: string
  roles: RoleName[]
  isActive: boolean
  createdAt: Date
}

function legacyRole(roles: readonly RoleName[]): string {
  return roles.includes("Admin") ? "admin" : "member"
}

function toMemberDto(member: {
  id: string
  userId: string
  roles: readonly string[]
  isActive: boolean
  createdAt: Date
  user: { name: string; email: string }
}): MemberDto {
  const roles = normalizeRoles(member.roles)
  return {
    id: member.id,
    userId: member.userId,
    name: member.user.name,
    email: member.user.email,
    role: legacyRole(roles),
    roles,
    isActive: member.isActive,
    createdAt: member.createdAt,
  }
}

function actorOf(ctx: ApiContext): { id: string } {
  if (!ctx.user || !ctx.member) {
    throw new AppError("UNAUTHENTICATED", "Authentication required.")
  }
  return { id: ctx.user.id }
}

function actorRole(ctx: ApiContext): string {
  return ctx.member?.roles.join(",") ?? "Admin"
}

function transact<T>(
  run: (tx: Prisma.TransactionClient) => Promise<T>,
): Promise<T> {
  return prisma.$transaction(run, {
    isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
  })
}

export async function getSettings(ctx: ApiContext): Promise<SettingsDto> {
  const settings = await findSettings(ctx.tenant.id)
  if (!settings) throw new AppError("NOT_FOUND", "Workspace not found.")
  return settings
}

export async function updateWorkspaceSettings(
  ctx: ApiContext,
  input: { name: string; timezone: string; defaultCurrency: "USD" | "BDT" },
  requestId: string,
): Promise<SettingsDto> {
  const actor = actorOf(ctx)

  return transact(async (tx) => {
    const before = await tx.organization.findUnique({
      where: { id: ctx.tenant.id },
      select: { name: true, timezone: true, defaultCurrency: true },
    })
    if (!before) throw new AppError("NOT_FOUND", "Workspace not found.")

    const after = await updateSettings(ctx.tenant.id, input, tx)
    await recordAudit(tx, {
      organizationId: ctx.tenant.id,
      actorId: actor.id,
      actorRole: actorRole(ctx),
      action: "workspace.settings.updated",
      entityType: "Organization",
      entityId: ctx.tenant.id,
      before,
      after: input,
      requestId,
    })
    return after
  })
}

export async function listWorkspaceMembers(
  ctx: ApiContext,
): Promise<MemberDto[]> {
  const members = await listMembers(ctx.tenant.id)
  return members.map(toMemberDto)
}

export type BillingDto = {
  plan: string | null
  status: string | null
  trialEnd: Date | null
  periodEnd: Date | null
  cancelAtPeriodEnd: boolean
  seats: number | null
}

export async function getBilling(ctx: ApiContext): Promise<BillingDto> {
  const subscription = await findLatestSubscription(ctx.tenant.id)
  const now = new Date()
  return {
    plan: subscription?.planKey ?? null,
    status: subscription?.status ?? null,
    trialEnd: subscription?.trialEndsAt ?? null,
    periodEnd: subscription?.currentPeriodEnd ?? null,
    cancelAtPeriodEnd: Boolean(
      subscription?.cancelledAt &&
        (!subscription.currentPeriodEnd ||
          subscription.currentPeriodEnd.getTime() > now.getTime()),
    ),
    seats: null,
  }
}

export type InvitationDto = {
  id: string
  email: string
  roles: RoleName[]
  status: string
  expiresAt: Date
  createdAt: Date
}

export async function listInvitations(ctx: ApiContext) {
  return listPendingInvitations(ctx.tenant.id)
}

export async function inviteMember(
  ctx: ApiContext,
  email: string,
  requestedRoles: readonly string[],
  requestId: string,
): Promise<InvitationDto> {
  const actor = actorOf(ctx)
  const roles = normalizeRoles(requestedRoles)
  if (roles.length === 0) {
    throw new AppError("VALIDATION_ERROR", "Select at least one role.", {
      fields: { roles: "Select at least one role." },
    })
  }

  const existingMember = await findMemberByEmail(ctx.tenant.id, email)
  if (existingMember) {
    throw new AppError("DUPLICATE", "That email already belongs to a member.")
  }

  const pending = await prisma.invitation.findFirst({
    where: {
      organizationId: ctx.tenant.id,
      email,
      status: "pending",
      expiresAt: { gt: new Date() },
    },
    select: { id: true },
  })
  if (pending) {
    throw new AppError("DUPLICATE", "There is already a pending invitation for this email.")
  }

  const memberCount = await countMembers(ctx.tenant.id)
  if (memberCount >= MEMBERSHIP_LIMIT) {
    throw new AppError("STATE_CONFLICT", "This workspace has reached its member limit.")
  }

  return transact(async (tx) => {
    const created = await createInvitation(tx, {
      organizationId: ctx.tenant.id,
      email,
      roles: roles as RoleType[],
      inviterId: actor.id,
      expiresAt: new Date(Date.now() + 7 * 24 * 3600_000),
    })

    await recordAudit(tx, {
      organizationId: ctx.tenant.id,
      actorId: actor.id,
      actorRole: actorRole(ctx),
      action: "invitation.created",
      entityType: "Invitation",
      entityId: created.id,
      after: { email, roles },
      requestId,
    })

    return { ...created, roles: normalizeRoles(created.roles) }
  })
}

export async function revokeInvitation(
  ctx: ApiContext,
  invitationId: string,
  requestId: string,
): Promise<{ deleted: true }> {
  const actor = actorOf(ctx)
  const existing = await findInvitation(ctx.tenant.id, invitationId)
  if (!existing) throw new AppError("NOT_FOUND", "Invitation not found.")

  await transact(async (tx) => {
    await deleteInvitation(ctx.tenant.id, invitationId, tx)
    await recordAudit(tx, {
      organizationId: ctx.tenant.id,
      actorId: actor.id,
      actorRole: actorRole(ctx),
      action: "invitation.revoked",
      entityType: "Invitation",
      entityId: invitationId,
      before: { email: existing.email },
      requestId,
    })
  })

  return { deleted: true }
}

export async function updateMember(
  ctx: ApiContext,
  memberId: string,
  input: { roles?: readonly string[]; isActive?: boolean },
  requestId: string,
): Promise<MemberDto> {
  const actor = actorOf(ctx)
  const roles =
    input.roles === undefined ? null : normalizeRoles(input.roles)
  if (roles && roles.length === 0) {
    throw new AppError("VALIDATION_ERROR", "Select at least one role.", {
      fields: { roles: "Select at least one role." },
    })
  }

  await transact(async (tx) => {
    const target = await findMember(ctx.tenant.id, memberId, tx)
    if (!target) throw new AppError("NOT_FOUND", "Member not found.")

    if (roles && isRemovingAdmin(target.roles, roles)) {
      const remaining = await countAdmins(ctx.tenant.id, target.id, tx)
      if (remaining === 0) {
        throw new AppError(
          "STATE_CONFLICT",
          "Cannot remove the Admin role from the last remaining admin.",
        )
      }
    }

    if (
      input.isActive === false &&
      target.isActive &&
      normalizeRoles(target.roles).includes("Admin")
    ) {
      const remaining = await countAdmins(ctx.tenant.id, target.id, tx)
      if (remaining === 0) {
        throw new AppError(
          "STATE_CONFLICT",
          "Cannot deactivate the last active admin.",
        )
      }
    }

    const data: { roles?: RoleType[]; isActive?: boolean } = {}
    if (roles) {
      data.roles = roles as RoleType[]
    }
    if (input.isActive !== undefined) data.isActive = input.isActive

    const updated = await updateMemberState(
      ctx.tenant.id,
      target.id,
      data,
      tx,
    )
    if (updated === 0) throw new AppError("NOT_FOUND", "Member not found.")

    const action =
      roles && input.isActive !== undefined
        ? "member.updated"
        : roles
          ? "member.roles.updated"
          : "member.activation.updated"

    await recordAudit(tx, {
      organizationId: ctx.tenant.id,
      actorId: actor.id,
      actorRole: actorRole(ctx),
      action,
      entityType: "Member",
      entityId: target.id,
      before: {
        roles: target.roles,
        isActive: target.isActive,
      },
      after: {
        roles: roles ?? target.roles,
        isActive: input.isActive ?? target.isActive,
      },
      requestId,
    })
  })

  const updated = await findMemberWithUser(ctx.tenant.id, memberId)
  if (!updated) throw new AppError("NOT_FOUND", "Member not found.")
  return toMemberDto(updated)
}

export async function acceptInvitation(
  ctx: ApiContext,
  invitationId: string,
  requestId: string,
): Promise<MemberDto> {
  if (!ctx.user) {
    throw new AppError("UNAUTHENTICATED", "Authentication required.")
  }
  const userId = ctx.user.id
  const email = ctx.user.email

  const member = await transact(async (tx) => {
    const invitation = await findInvitation(ctx.tenant.id, invitationId, tx)
    if (!invitation) throw new AppError("NOT_FOUND", "Invitation not found.")

    const state = invitationState(invitation, email)
    if (state !== "ok") {
      const message =
        state === "expired"
          ? "This invitation has expired."
          : state === "wrong_email"
            ? "This invitation is for a different email address."
            : state === "no_roles"
              ? "This invitation has no roles. Ask an admin to re-invite you."
              : "This invitation was already used."
      throw new AppError(
        state === "wrong_email" ? "FORBIDDEN" : "STATE_CONFLICT",
        message,
      )
    }

    const claimed = await tx.invitation.updateMany({
      where: {
        id: invitation.id,
        organizationId: ctx.tenant.id,
        status: "pending",
      },
      data: { status: "accepted" },
    })
    if (claimed.count !== 1) {
      throw new AppError("STATE_CONFLICT", "This invitation was already used.")
    }

    const existing = await tx.member.findFirst({
      where: { organizationId: ctx.tenant.id, userId },
      select: { id: true, roles: true, isActive: true },
    })

    if (!existing) {
      const total = await countMembers(ctx.tenant.id, tx)
      if (total >= MEMBERSHIP_LIMIT) {
        throw new AppError(
          "STATE_CONFLICT",
          "This workspace has reached its member limit.",
        )
      }
    }

    const roles = normalizeRoles(invitation.roles) as RoleType[]
    const saved = existing
      ? await tx.member.update({
          where: { id: existing.id },
          data: { roles, isActive: true },
          select: {
            id: true,
            userId: true,
            roles: true,
            isActive: true,
            createdAt: true,
          },
        })
      : await tx.member.create({
          data: {
            id: randomUUID(),
            organizationId: ctx.tenant.id,
            userId,
            roles,
            isActive: true,
          },
          select: {
            id: true,
            userId: true,
            roles: true,
            isActive: true,
            createdAt: true,
          },
        })

    await recordAudit(tx, {
      organizationId: ctx.tenant.id,
      actorId: userId,
      actorRole: roles.join(","),
      action: "member.invitation.accepted",
      entityType: "Member",
      entityId: saved.id,
      before: existing
        ? { roles: existing.roles, isActive: existing.isActive }
        : undefined,
      after: { roles: saved.roles, isActive: saved.isActive },
      requestId,
    })

    return saved
  })

  const updated = await findMemberWithUser(ctx.tenant.id, member.id)
  if (!updated) throw new AppError("NOT_FOUND", "Member not found.")
  return toMemberDto(updated)
}