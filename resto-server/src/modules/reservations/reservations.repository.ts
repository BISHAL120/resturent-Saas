import { Prisma } from "@prisma/client"

import { prisma } from "@/lib/prisma"

type Db = Prisma.TransactionClient | typeof prisma

const reservationSelect = {
  id: true,
  branchId: true,
  tableId: true,
  tableSessionId: true,
  visitorId: true,
  guestName: true,
  guestPhone: true,
  guestEmail: true,
  partySize: true,
  reservationAt: true,
  durationMinutes: true,
  status: true,
  note: true,
  source: true,
  confirmedAt: true,
  seatedAt: true,
  cancelledAt: true,
  cancelReason: true,
  createdAt: true,
  table: { select: { label: true, zone: true } },
} as const

export type ReservationRow = Prisma.ReservationGetPayload<{
  select: typeof reservationSelect
}>

export function findReservation(
  organizationId: string,
  reservationId: string,
  db: Db = prisma,
) {
  return db.reservation.findFirst({
    where: { id: reservationId, organizationId },
    select: reservationSelect,
  })
}

export function listReservations(
  organizationId: string,
  filters: { status?: string; from?: Date; to?: Date },
  take: number,
) {
  return prisma.reservation.findMany({
    where: {
      organizationId,
      ...(filters.status ? { status: filters.status as never } : {}),
      ...(filters.from || filters.to
        ? {
            reservationAt: {
              ...(filters.from ? { gte: filters.from } : {}),
              ...(filters.to ? { lt: filters.to } : {}),
            },
          }
        : {}),
    },
    orderBy: [{ reservationAt: "asc" }, { createdAt: "asc" }],
    take,
    select: reservationSelect,
  })
}

export function listGuestReservations(
  organizationId: string,
  visitorId: string,
  take: number,
) {
  return prisma.reservation.findMany({
    where: { organizationId, visitorId },
    orderBy: [{ reservationAt: "desc" }, { createdAt: "desc" }],
    take,
    select: reservationSelect,
  })
}

export function defaultBranch(organizationId: string) {
  return prisma.branch.findFirst({
    where: { organizationId, status: "active" },
    orderBy: { createdAt: "asc" },
    select: { id: true },
  })
}

export function candidateTables(
  organizationId: string,
  branchId: string,
  partySize: number,
  db: Db = prisma,
) {
  return db.table.findMany({
    where: { organizationId, branchId, seats: { gte: partySize } },
    orderBy: [{ seats: "asc" }, { position: "asc" }],
    select: { id: true, label: true, seats: true, status: true },
  })
}

export function activeReservationsForTables(
  organizationId: string,
  tableIds: string[],
  from: Date,
  to: Date,
  db: Db = prisma,
) {
  if (tableIds.length === 0) return Promise.resolve([])
  return db.reservation.findMany({
    where: {
      organizationId,
      tableId: { in: tableIds },
      status: { in: ["pending", "confirmed", "seated"] },
      reservationAt: { gte: from, lt: to },
    },
    select: { id: true, tableId: true, reservationAt: true, durationMinutes: true },
  })
}

export function createReservation(
  tx: Prisma.TransactionClient,
  data: {
    organizationId: string
    branchId: string
    tableId: string
    visitorId?: string | null
    guestName: string
    guestPhone: string
    guestEmail?: string | null
    partySize: number
    reservationAt: Date
    durationMinutes: number
    note?: string | null
    source: string
    createdById?: string | null
  },
) {
  return tx.reservation.create({
    data: {
      organizationId: data.organizationId,
      branchId: data.branchId,
      tableId: data.tableId,
      visitorId: data.visitorId ?? null,
      guestName: data.guestName,
      guestPhone: data.guestPhone,
      guestEmail: data.guestEmail ?? null,
      partySize: data.partySize,
      reservationAt: data.reservationAt,
      durationMinutes: data.durationMinutes,
      note: data.note ?? null,
      source: data.source,
      createdById: data.createdById ?? null,
    },
    select: reservationSelect,
  })
}

export async function updateReservation(
  tx: Prisma.TransactionClient,
  organizationId: string,
  reservationId: string,
  data: Prisma.ReservationUncheckedUpdateManyInput,
) {
  const result = await tx.reservation.updateMany({
    where: { id: reservationId, organizationId },
    data,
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
    select: { id: true },
  })
}

export function createSession(
  tx: Prisma.TransactionClient,
  organizationId: string,
  tableId: string,
  guestCount: number,
  openedById: string | null,
) {
  return tx.tableSession.create({
    data: { organizationId, tableId, guestCount, openedById },
    select: { id: true, guestCount: true, openedAt: true },
  })
}

export async function setTableStatus(
  tx: Prisma.TransactionClient,
  organizationId: string,
  tableId: string,
  status: "free" | "occupied" | "reserved" | "cleaning",
) {
  await tx.table.updateMany({
    where: { id: tableId, organizationId },
    data: { status },
  })
}

export async function closeSession(
  tx: Prisma.TransactionClient,
  organizationId: string,
  sessionId: string,
) {
  await tx.tableSession.updateMany({
    where: { id: sessionId, organizationId, status: "open" },
    data: { status: "closed", closedAt: new Date() },
  })
}

export async function otherActiveReservationsForTable(
  tx: Prisma.TransactionClient,
  organizationId: string,
  tableId: string,
  excludeId: string,
) {
  return tx.reservation.count({
    where: {
      organizationId,
      tableId,
      id: { not: excludeId },
      status: { in: ["pending", "confirmed", "seated"] },
    },
  })
}
