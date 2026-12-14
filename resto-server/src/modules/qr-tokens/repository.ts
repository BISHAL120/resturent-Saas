import type { Prisma } from "@prisma/client"

import { prisma } from "@/lib/prisma"

type Db = Prisma.TransactionClient | typeof prisma

export const tableQrSelect = {
  id: true,
  branchId: true,
  label: true,
  zone: true,
  seats: true,
  status: true,
  qrTokenVersion: true,
  qrRevokedAt: true,
} as const

export function findTableQr(
  organizationId: string,
  tableId: string,
  db: Db = prisma,
) {
  return db.table.findFirst({
    where: { id: tableId, organizationId },
    select: tableQrSelect,
  })
}

export function findBranchName(
  organizationId: string,
  branchId: string,
  db: Db = prisma,
) {
  return db.branch.findFirst({
    where: { id: branchId, organizationId },
    select: { id: true, name: true },
  })
}

/**
 * Bump the token version and un-revoke the table. Any previously printed code
 * (signed over the old version) stops resolving.
 */
export async function rotateTableQr(
  organizationId: string,
  tableId: string,
  db: Db = prisma,
) {
  const result = await db.table.updateMany({
    where: { id: tableId, organizationId },
    data: { qrTokenVersion: { increment: 1 }, qrRevokedAt: null },
  })
  if (result.count === 0) return null
  return findTableQr(organizationId, tableId, db)
}

/** Disable the current token without changing its version. */
export async function revokeTableQr(
  organizationId: string,
  tableId: string,
  revokedAt: Date,
  db: Db = prisma,
) {
  const result = await db.table.updateMany({
    where: { id: tableId, organizationId },
    data: { qrRevokedAt: revokedAt },
  })
  if (result.count === 0) return null
  return findTableQr(organizationId, tableId, db)
}
