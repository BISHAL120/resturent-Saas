import type { Prisma } from "@prisma/client"

import { prisma } from "@/lib/prisma"

type Db = Prisma.TransactionClient | typeof prisma

export function loyaltyBalance(
  db: Db,
  organizationId: string,
  customerId: string,
): Promise<number> {
  return db.loyaltyEntry
    .aggregate({
      where: { organizationId, customerId },
      _sum: { stampsDelta: true },
    })
    .then((row) => row._sum.stampsDelta ?? 0)
}

export function lifetimeEarned(
  db: Db,
  organizationId: string,
  customerId: string,
): Promise<number> {
  return db.loyaltyEntry
    .aggregate({
      where: { organizationId, customerId, stampsDelta: { gt: 0 } },
      _sum: { stampsDelta: true },
    })
    .then((row) => row._sum.stampsDelta ?? 0)
}

/**
 * Serialize ledger writes for one customer. Two checkouts redeeming at the
 * same time must not both read the same balance and push it negative.
 */
export async function lockCustomer(
  tx: Prisma.TransactionClient,
  organizationId: string,
  customerId: string,
): Promise<void> {
  await tx.$queryRaw`
    SELECT "id" FROM "Customer"
    WHERE "id" = ${customerId} AND "organizationId" = ${organizationId}
    FOR UPDATE
  `
}

export function addEntry(
  tx: Prisma.TransactionClient,
  data: {
    organizationId: string
    customerId: string
    orderId: string | null
    stampsDelta: number
    reason: string
  },
) {
  return tx.loyaltyEntry.create({ data })
}

/** skipDuplicates keeps completion retries from earning twice. */
export function addEarnEntry(
  tx: Prisma.TransactionClient,
  data: {
    organizationId: string
    customerId: string
    orderId: string
    reason: string
  },
) {
  return tx.loyaltyEntry.createMany({
    data: [{ ...data, stampsDelta: 1 }],
    skipDuplicates: true,
  })
}
