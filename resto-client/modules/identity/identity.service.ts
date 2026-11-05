/**
 * Identity service: workspace settings and membership administration.
 * Every query is scoped by the caller's organizationId.
 */
import { Prisma, type RoleType } from "@prisma/client"

import { prisma } from "@/lib/prisma"
import { recordAudit } from "@/lib/platform/audit"
import type { ApiContext } from "@/lib/platform/auth"
import { AppError } from "@/lib/platform/errors"
import { normalizeRoles, type RoleName } from "@/lib/rbac"

import {
  countAdmins,
  createInvitation,
  findLatestSubscription,
  deleteInvitation,
  findInvitation,
  findMember,
  findMemberWithUser,
  findSettings,
  listMembers,
  listPendingInvitations,
  updateMemberState,
  updateSettings,
} from "./identity.repository"
import { isRemovingAdmin, nextAuthRole } from "./identity.rules"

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
  role: string
  roles: RoleName[]
  isActive: boolean
  createdAt: Date
}

function actorOf(ctx: ApiContext): { id: string; role: string } {
  if (!ctx.user || !ctx.member) {
    throw new AppError("UNAUTHENTICATED", "Authentication required.")
  }
  return { id: ctx.user.id, role: ctx.member.role }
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
      actorRole: "Admin",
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
  return members.map((member) => ({
    id: member.id,
    userId: member.userId,
    name: member.user.name,
    email: member.user.email,
    role: member.role,
    roles: normalizeRoles(member.roles),
    isActive: member.isActive,
    createdAt: member.createdAt,
  }))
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
  return {
    plan: subscription?.plan ?? null,
    status: subscription?.status ?? null,
    trialEnd: subscription?.trialEnd ?? null,
    periodEnd: subscription?.periodEnd ?? null,
    cancelAtPeriodEnd: subscription?.cancelAtPeriodEnd ?? false,
    seats: subscription?.seats ?? null,
  }
}

export type InvitationDto = {
  id: string
  email: string
  role: string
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
  requestId: string,
): Promise<InvitationDto> {
  const actor = actorOf(ctx)
  const pending = await prisma.invitation.findFirst({
    where: { organizationId: ctx.tenant.id, email, status: "pending" },
    select: { id: true },
  })
  if (pending) {
    throw new AppError("DUPLICATE", "There is already a pending invitation for this email.")
  }

  return transact(async (tx) => {
    const created = await createInvitation(tx, {
      organizationId: ctx.tenant.id,
      email,
      role: "member",
      inviterId: actor.id,
      expiresAt: new Date(Date.now() + 7 * 24 * 3600_000),
    })

    await recordAudit(tx, {
      organizationId: ctx.tenant.id,
      actorId: actor.id,
      actorRole: "Admin",
      action: "invitation.created",
      entityType: "Invitation",
      entityId: created.id,
      after: { email, role: "member" },
      requestId,
    })

    return { ...created, role: created.role ?? "member" }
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
    await deleteInvitation(ctx.tenant.id, invitationId)
    await recordAudit(tx, {
      organizationId: ctx.tenant.id,
      actorId: actor.id,
      actorRole: "Admin",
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

    const data: { roles?: RoleType[]; role?: string; isActive?: boolean } = {}
    if (roles) {
      data.roles = roles as RoleType[]
      data.role = nextAuthRole(target.role, roles)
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
      actorRole: "Admin",
      action,
      entityType: "Member",
      entityId: target.id,
      before: {
        roles: target.roles,
        role: target.role,
        isActive: target.isActive,
      },
      after: {
        roles: roles ?? target.roles,
        role: data.role ?? target.role,
        isActive: input.isActive ?? target.isActive,
      },
      requestId,
    })
  })

  const updated = await findMemberWithUser(ctx.tenant.id, memberId)
  if (!updated) throw new AppError("NOT_FOUND", "Member not found.")
  return {
    id: updated.id,
    userId: updated.userId,
    name: updated.user.name,
    email: updated.user.email,
    role: updated.role,
    roles: normalizeRoles(updated.roles),
    isActive: updated.isActive,
    createdAt: updated.createdAt,
  }
}

export async function setMemberRoles(
  ctx: ApiContext,
  memberId: string,
  requestedRoles: readonly string[],
  requestId: string,
): Promise<MemberDto> {
  return updateMember(ctx, memberId, { roles: requestedRoles }, requestId)
}