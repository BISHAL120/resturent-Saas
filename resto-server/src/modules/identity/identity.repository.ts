import { randomUUID } from "node:crypto"

import type { Prisma, PrismaClient, RoleType } from "@prisma/client"

import { prisma } from "@/lib/prisma"

type Db = PrismaClient | Prisma.TransactionClient

const settingsSelect = {
  id: true,
  name: true,
  slug: true,
  timezone: true,
  defaultCurrency: true,
} as const

const memberSelect = {
  id: true,
  userId: true,
  roles: true,
  isActive: true,
  createdAt: true,
  user: { select: { name: true, email: true } },
} as const

export function findSettings(organizationId: string) {
  return prisma.organization.findUnique({
    where: { id: organizationId },
    select: settingsSelect,
  })
}

export function updateSettings(
  organizationId: string,
  data: { name: string; timezone: string; defaultCurrency: "USD" | "BDT" },
  db: Db = prisma,
) {
  return db.organization.update({
    where: { id: organizationId },
    data,
    select: settingsSelect,
  })
}

export function listMembers(organizationId: string) {
  return prisma.member.findMany({
    where: { organizationId },
    orderBy: { createdAt: "asc" },
    select: memberSelect,
  })
}

export function findMember(
  organizationId: string,
  memberId: string,
  db: Db = prisma,
) {
  return db.member.findFirst({
    where: { id: memberId, organizationId },
    select: { id: true, userId: true, roles: true, isActive: true },
  })
}

export function findMemberByEmail(organizationId: string, email: string) {
  return prisma.member.findFirst({
    where: { organizationId, user: { email } },
    select: { id: true },
  })
}

export function countMembers(
  organizationId: string,
  db: Db = prisma,
) {
  return db.member.count({ where: { organizationId } })
}

export function findMemberWithUser(organizationId: string, memberId: string) {
  return prisma.member.findFirst({
    where: { id: memberId, organizationId },
    select: memberSelect,
  })
}

export function countAdmins(
  organizationId: string,
  excludeMemberId: string,
  db: Db = prisma,
) {
  return db.member.count({
    where: {
      organizationId,
      id: { not: excludeMemberId },
      roles: { has: "Admin" },
      isActive: true,
    },
  })
}

export async function updateMemberState(
  organizationId: string,
  memberId: string,
  data: { roles?: RoleType[]; isActive?: boolean },
  db: Db = prisma,
): Promise<number> {
  const result = await db.member.updateMany({
    where: { id: memberId, organizationId },
    data,
  })
  return result.count
}

export function listPendingInvitations(organizationId: string) {
  return prisma.invitation.findMany({
    where: {
      organizationId,
      status: "pending",
      expiresAt: { gt: new Date() },
    },
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      email: true,
      roles: true,
      status: true,
      expiresAt: true,
      createdAt: true,
    },
  })
}

export function findInvitation(
  organizationId: string,
  invitationId: string,
  db: Db = prisma,
) {
  return db.invitation.findFirst({
    where: { id: invitationId, organizationId },
    select: {
      id: true,
      email: true,
      roles: true,
      status: true,
      expiresAt: true,
    },
  })
}

export function createInvitation(
  db: Prisma.TransactionClient | typeof prisma,
  data: {
    organizationId: string
    email: string
    roles: RoleType[]
    inviterId: string
    expiresAt: Date
  },
) {
  return db.invitation.create({
    data: {
      id: randomUUID(),
      organizationId: data.organizationId,
      email: data.email,
      roles: data.roles,
      status: "pending",
      inviterId: data.inviterId,
      expiresAt: data.expiresAt,
    },
    select: {
      id: true,
      email: true,
      roles: true,
      status: true,
      expiresAt: true,
      createdAt: true,
    },
  })
}

export async function deleteInvitation(
  organizationId: string,
  invitationId: string,
  db: Db = prisma,
): Promise<number> {
  const result = await db.invitation.deleteMany({
    where: { id: invitationId, organizationId },
  })
  return result.count
}
export function findLatestSubscription(organizationId: string) {
  return prisma.subscription.findFirst({
    where: { referenceId: organizationId },
    orderBy: { createdAt: "desc" },
    select: {
      plan: true,
      status: true,
      trialStart: true,
      trialEnd: true,
      periodStart: true,
      periodEnd: true,
      cancelAtPeriodEnd: true,
      seats: true,
    },
  })
}
