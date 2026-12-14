import type { Prisma } from "@prisma/client"

import { prisma } from "@/lib/prisma"

type Db = Prisma.TransactionClient | typeof prisma

const branchSelect = {
  id: true,
  name: true,
  description: true,
  address: true,
  phone: true,
  email: true,
  logoUrl: true,
  bannerUrl: true,
  openingHours: true,
  socialLinks: true,
  timezone: true,
  currency: true,
  taxRateBps: true,
  serviceChargeBps: true,
  acceptingOrders: true,
  etaOverrideMinutes: true,
  deliveryEnabled: true,
  deliveryFeeMinor: true,
  deliveryFreeAboveMinor: true,
  deliveryMinOrderMinor: true,
  deliveryEtaMinutes: true,
  notice: true,
  noticeUntil: true,
} as const

const sessionSelect = {
  id: true,
  guestCount: true,
  openedAt: true,
  openedById: true,
} as const

const tableSelect = {
  id: true,
  label: true,
  zone: true,
  seats: true,
  status: true,
  position: true,
} as const

export function listBranches(organizationId: string) {
  return prisma.branch.findMany({
    where: { organizationId },
    orderBy: { createdAt: "asc" },
    select: branchSelect,
  })
}

export function findBranch(organizationId: string, branchId: string) {
  return prisma.branch.findFirst({
    where: { id: branchId, organizationId },
    select: branchSelect,
  })
}

export async function updateBranch(
  organizationId: string,
  branchId: string,
  data: {
    name?: string
    description?: string | null
    address?: string | null
    phone?: string | null
    email?: string | null
    logoUrl?: string | null
    bannerUrl?: string | null
    openingHours?: Prisma.InputJsonValue
    socialLinks?: Prisma.InputJsonValue
    timezone?: string
    taxRateBps?: number
    serviceChargeBps?: number
    acceptingOrders?: boolean
    etaOverrideMinutes?: number | null
    deliveryEnabled?: boolean
    deliveryFeeMinor?: number
    deliveryFreeAboveMinor?: number | null
    deliveryMinOrderMinor?: number
    deliveryEtaMinutes?: number | null
    notice?: string | null
    noticeUntil?: Date | null
  },
) {
  const result = await prisma.branch.updateMany({
    where: { id: branchId, organizationId },
    data,
  })
  if (result.count === 0) return null
  return findBranch(organizationId, branchId)
}

export function listTables(organizationId: string) {
  return prisma.table.findMany({
    where: { organizationId },
    orderBy: [{ position: "asc" }, { label: "asc" }],
    select: {
      ...tableSelect,
      sessions: {
        where: { status: "open" },
        orderBy: { openedAt: "desc" },
        take: 1,
        select: sessionSelect,
      },
    },
  })
}

export function findTable(organizationId: string, tableId: string) {
  return prisma.table.findFirst({
    where: { id: tableId, organizationId },
    select: {
      ...tableSelect,
      sessions: {
        where: { status: "open" },
        orderBy: { openedAt: "desc" },
        take: 1,
        select: sessionSelect,
      },
    },
  })
}

export function findTableBasic(
  organizationId: string,
  tableId: string,
  db: Db = prisma,
) {
  return db.table.findFirst({
    where: { id: tableId, organizationId },
    select: tableSelect,
  })
}

export function defaultBranch(organizationId: string) {
  return prisma.branch.findFirst({
    where: { organizationId },
    orderBy: { createdAt: "asc" },
    select: { id: true, currency: true },
  })
}

export function findDefaultBranch(organizationId: string) {
  return prisma.branch.findFirst({
    where: { organizationId },
    orderBy: { createdAt: "asc" },
    select: { id: true },
  })
}

/** Full profile of the workspace's default (oldest) branch. */
export function findDefaultBranchProfile(organizationId: string) {
  return prisma.branch.findFirst({
    where: { organizationId },
    orderBy: { createdAt: "asc" },
    select: branchSelect,
  })
}

export function createTable(
  organizationId: string,
  data: {
    branchId: string
    label: string
    zone?: string
    seats: number
    position?: number
  },
) {
  return prisma.table.create({
    data: {
      organizationId,
      branchId: data.branchId,
      label: data.label,
      zone: data.zone ?? "Main",
      seats: data.seats,
      position: data.position ?? 0,
    },
    select: tableSelect,
  })
}

export async function updateTable(
  organizationId: string,
  tableId: string,
  data: { label?: string; zone?: string; seats?: number; position?: number },
) {
  const result = await prisma.table.updateMany({
    where: { id: tableId, organizationId },
    data,
  })
  if (result.count === 0) return null
  return findTableBasic(organizationId, tableId)
}

export async function deleteTable(
  organizationId: string,
  tableId: string,
): Promise<number> {
  const result = await prisma.table.deleteMany({
    where: { id: tableId, organizationId },
  })
  return result.count
}

export function findOpenSession(
  organizationId: string,
  tableId: string,
  db: Db = prisma,
) {
  return db.tableSession.findFirst({
    where: { organizationId, tableId, status: "open" },
    select: { id: true, guestCount: true, openedAt: true, openedById: true },
  })
}

export function createSession(
  organizationId: string,
  tableId: string,
  guestCount: number,
  openedById: string | null,
  db: Db = prisma,
) {
  return db.tableSession.create({
    data: { organizationId, tableId, guestCount, openedById },
    select: sessionSelect,
  })
}

export async function closeSession(
  organizationId: string,
  sessionId: string,
  db: Db = prisma,
): Promise<number> {
  const result = await db.tableSession.updateMany({
    where: { id: sessionId, organizationId, status: "open" },
    data: { status: "closed", closedAt: new Date() },
  })
  return result.count
}

export async function setTableStatus(
  organizationId: string,
  tableId: string,
  status: "free" | "occupied" | "reserved" | "cleaning",
  db: Db = prisma,
): Promise<number> {
  const result = await db.table.updateMany({
    where: { id: tableId, organizationId },
    data: { status },
  })
  return result.count
}

export async function moveSession(
  organizationId: string,
  sessionId: string,
  toTableId: string,
  db: Db = prisma,
): Promise<number> {
  const result = await db.tableSession.updateMany({
    where: { id: sessionId, organizationId, status: "open" },
    data: { tableId: toTableId },
  })
  return result.count
}