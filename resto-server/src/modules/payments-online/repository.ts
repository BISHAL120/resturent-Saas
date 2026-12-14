import type { Prisma } from "@prisma/client"

import { prisma } from "@/lib/prisma"

export const attemptSelect = {
  id: true,
  organizationId: true,
  orderId: true,
  provider: true,
  providerRef: true,
  status: true,
  amountMinor: true,
  currency: true,
  checkoutUrl: true,
  customerEmail: true,
  customerName: true,
  metadata: true,
  expiresAt: true,
  paidAt: true,
  createdAt: true,
  updatedAt: true,
} as const

export type PaymentAttemptRow = Prisma.PaymentAttemptGetPayload<{
  select: typeof attemptSelect
}>

export function findOrderForOnlinePayment(
  organizationId: string,
  reference: string,
) {
  return prisma.order.findFirst({
    where: { organizationId, publicReference: reference },
    select: {
      id: true,
      organizationId: true,
      publicReference: true,
      totalMinor: true,
      currency: true,
      paymentStatus: true,
      status: true,
      guestName: true,
      guestPhone: true,
      guestTokenHash: true,
      organization: { select: { slug: true } },
    },
  })
}

export function findAttemptForOrder(
  organizationId: string,
  orderId: string,
  attemptId: string,
) {
  return prisma.paymentAttempt.findFirst({
    where: { id: attemptId, organizationId, orderId },
    select: attemptSelect,
  })
}

export function findAttemptById(organizationId: string, attemptId: string) {
  return prisma.paymentAttempt.findFirst({
    where: { id: attemptId, organizationId },
    select: attemptSelect,
  })
}

export function findReusableAttempt(input: {
  organizationId: string
  orderId: string
  provider: string
  amountMinor: number
}) {
  return prisma.paymentAttempt.findFirst({
    where: {
      organizationId: input.organizationId,
      orderId: input.orderId,
      provider: input.provider,
      amountMinor: input.amountMinor,
      status: "pending",
      checkoutUrl: { not: null },
      OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }],
    },
    orderBy: { createdAt: "desc" },
    select: attemptSelect,
  })
}

export function createAttempt(
  data: Prisma.PaymentAttemptUncheckedCreateInput,
) {
  return prisma.paymentAttempt.create({ data, select: attemptSelect })
}

export async function updateAttempt(
  organizationId: string,
  attemptId: string,
  data: Prisma.PaymentAttemptUpdateManyMutationInput,
) {
  await prisma.paymentAttempt.updateMany({
    where: { id: attemptId, organizationId },
    data,
  })
  return findAttemptById(organizationId, attemptId)
}

export function findAttemptByProviderRef(provider: string, providerRef: string) {
  return prisma.paymentAttempt.findFirst({
    where: { provider, providerRef },
    select: attemptSelect,
  })
}

export function findLatestAttemptForOrder(
  provider: string,
  orderId: string,
  organizationId?: string,
) {
  return prisma.paymentAttempt.findFirst({
    where: {
      provider,
      orderId,
      ...(organizationId ? { organizationId } : {}),
    },
    orderBy: { createdAt: "desc" },
    select: attemptSelect,
  })
}

/** Attempt plus the tenant slug and order reference needed for redirects. */
export function findAttemptContext(organizationId: string, attemptId: string) {
  return prisma.paymentAttempt.findFirst({
    where: { id: attemptId, organizationId },
    select: {
      ...attemptSelect,
      order: { select: { publicReference: true } },
      organization: { select: { slug: true } },
    },
  })
}

export function findPaymentEvent(provider: string, eventId: string) {
  return prisma.paymentEvent.findUnique({
    where: { provider_eventId: { provider, eventId } },
    select: { id: true, result: true },
  })
}

export function upsertPaymentEvent(input: {
  provider: string
  eventId: string
  eventType: string
  attemptId?: string | null
  payload: Prisma.InputJsonValue
  result: string
}) {
  return prisma.paymentEvent.upsert({
    where: {
      provider_eventId: { provider: input.provider, eventId: input.eventId },
    },
    create: {
      provider: input.provider,
      eventId: input.eventId,
      eventType: input.eventType,
      attemptId: input.attemptId ?? null,
      payload: input.payload,
      result: input.result,
    },
    update: {},
    select: { id: true },
  })
}
