import type { Prisma, PrismaClient } from "@prisma/client"

import { prisma } from "@/lib/prisma"

type Db = PrismaClient | Prisma.TransactionClient

export const subscriptionSelect = {
  id: true,
  organizationId: true,
  planKey: true,
  interval: true,
  status: true,
  provider: true,
  providerSubscriptionRef: true,
  currency: true,
  currentPeriodStart: true,
  currentPeriodEnd: true,
  trialEndsAt: true,
  graceEndsAt: true,
  cancelledAt: true,
  createdAt: true,
  updatedAt: true,
} as const

export type SubscriptionRow = Prisma.SubscriptionGetPayload<{
  select: typeof subscriptionSelect
}>

export const invoiceSelect = {
  id: true,
  organizationId: true,
  subscriptionId: true,
  planKey: true,
  interval: true,
  amountMinor: true,
  currency: true,
  provider: true,
  providerRef: true,
  checkoutUrl: true,
  status: true,
  periodStart: true,
  periodEnd: true,
  paidAt: true,
  createdAt: true,
  updatedAt: true,
} as const

export type InvoiceRow = Prisma.SubscriptionInvoiceGetPayload<{
  select: typeof invoiceSelect
}>

export function findLatestSubscription(
  organizationId: string,
  db: Db = prisma,
) {
  return db.subscription.findFirst({
    where: { organizationId },
    orderBy: { createdAt: "desc" },
    select: subscriptionSelect,
  })
}

export function findSubscriptionByProviderRef(
  provider: string,
  providerSubscriptionRef: string,
  db: Db = prisma,
) {
  return db.subscription.findFirst({
    where: { provider, providerSubscriptionRef },
    select: subscriptionSelect,
  })
}

export function findSubscriptionById(id: string, db: Db = prisma) {
  return db.subscription.findUnique({
    where: { id },
    select: subscriptionSelect,
  })
}

export function listInvoices(
  organizationId: string,
  limit = 24,
  db: Db = prisma,
) {
  return db.subscriptionInvoice.findMany({
    where: { organizationId },
    orderBy: { createdAt: "desc" },
    take: limit,
    select: invoiceSelect,
  })
}

export function findInvoiceById(id: string, db: Db = prisma) {
  return db.subscriptionInvoice.findUnique({
    where: { id },
    select: invoiceSelect,
  })
}

export function findInvoiceByProviderRef(
  provider: string,
  providerRef: string,
  db: Db = prisma,
) {
  return db.subscriptionInvoice.findFirst({
    where: { provider, providerRef },
    select: invoiceSelect,
  })
}

export function findLatestPendingInvoice(
  organizationId: string,
  provider?: string,
  db: Db = prisma,
) {
  return db.subscriptionInvoice.findFirst({
    where: {
      organizationId,
      status: "pending",
      ...(provider ? { provider } : {}),
    },
    orderBy: { createdAt: "desc" },
    select: invoiceSelect,
  })
}

export function createInvoice(
  data: Prisma.SubscriptionInvoiceUncheckedCreateInput,
  db: Db = prisma,
) {
  return db.subscriptionInvoice.create({ data, select: invoiceSelect })
}

export function updateInvoice(
  id: string,
  data: Prisma.SubscriptionInvoiceUpdateManyMutationInput,
  db: Db = prisma,
) {
  return db.subscriptionInvoice.updateMany({ where: { id }, data })
}

export function findEvent(provider: string, eventId: string, db: Db = prisma) {
  return db.subscriptionEvent.findUnique({
    where: { provider_eventId: { provider, eventId } },
    select: { id: true, result: true },
  })
}

export function recordEvent(
  input: {
    provider: string
    eventId: string
    eventType: string
    organizationId?: string | null
    subscriptionId?: string | null
    invoiceId?: string | null
    payload: Prisma.InputJsonValue
    result: string
  },
  db: Db = prisma,
) {
  return db.subscriptionEvent.upsert({
    where: {
      provider_eventId: { provider: input.provider, eventId: input.eventId },
    },
    create: {
      provider: input.provider,
      eventId: input.eventId,
      eventType: input.eventType,
      organizationId: input.organizationId ?? null,
      subscriptionId: input.subscriptionId ?? null,
      invoiceId: input.invoiceId ?? null,
      payload: input.payload,
      result: input.result,
    },
    update: {},
    select: { id: true },
  })
}
