import { Prisma } from "@prisma/client"

import { prisma } from "@/lib/prisma"

const paymentSelect = {
  id: true,
  orderId: true,
  type: true,
  method: true,
  amountMinor: true,
  tipMinor: true,
  status: true,
  reference: true,
  parentPaymentId: true,
  createdAt: true,
} as const

export function findPayment(
  organizationId: string,
  paymentId: string,
  db: Prisma.TransactionClient | typeof prisma = prisma,
) {
  return db.payment.findFirst({
    where: { id: paymentId, organizationId },
    select: paymentSelect,
  })
}

export function createPayment(
  tx: Prisma.TransactionClient,
  data: {
    organizationId: string
    orderId: string
    type: "payment" | "refund"
    method: "cash" | "card" | "wallet" | "online"
    amountMinor: number
    tipMinor?: number
    reference: string
    parentPaymentId?: string
    createdById: string | null
  },
) {
  return tx.payment.create({
    data: {
      organizationId: data.organizationId,
      orderId: data.orderId,
      type: data.type,
      method: data.method,
      amountMinor: data.amountMinor,
      tipMinor: data.tipMinor ?? 0,
      status: "captured",
      reference: data.reference,
      parentPaymentId: data.parentPaymentId,
      createdById: data.createdById,
    },
    select: paymentSelect,
  })
}

export function listPayments(
  organizationId: string,
  filters: { orderId?: string; method?: string },
  take: number,
  cursorWhere: Prisma.PaymentWhereInput,
) {
  return prisma.payment.findMany({
    where: {
      organizationId,
      ...(filters.orderId ? { orderId: filters.orderId } : {}),
      ...(filters.method ? { method: filters.method as never } : {}),
      ...cursorWhere,
    },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    take,
    select: paymentSelect,
  })
}

export async function sumsForOrder(
  organizationId: string,
  orderId: string,
  db: Prisma.TransactionClient | typeof prisma = prisma,
) {
  const rows = await db.payment.groupBy({
    by: ["type"],
    where: {
      organizationId,
      orderId,
      status: "captured",
    },
    _sum: { amountMinor: true, tipMinor: true },
  })

  let paidMinor = 0
  let refundedMinor = 0
  let tipMinor = 0
  for (const row of rows) {
    if (row.type === "payment") {
      paidMinor += row._sum.amountMinor ?? 0
      tipMinor += row._sum.tipMinor ?? 0
    } else {
      refundedMinor += row._sum.amountMinor ?? 0
    }
  }
  return { paidMinor, refundedMinor, tipMinor, netPaidMinor: paidMinor - refundedMinor }
}

export async function refundedForPayment(
  organizationId: string,
  paymentId: string,
  db: Prisma.TransactionClient | typeof prisma = prisma,
) {
  const result = await db.payment.aggregate({
    where: {
      organizationId,
      parentPaymentId: paymentId,
      type: "refund",
      status: "captured",
    },
    _sum: { amountMinor: true },
  })
  return result._sum.amountMinor ?? 0
}

export function orderPayments(organizationId: string, orderId: string) {
  return prisma.payment.findMany({
    where: { organizationId, orderId },
    orderBy: { createdAt: "asc" },
    select: paymentSelect,
  })
}
