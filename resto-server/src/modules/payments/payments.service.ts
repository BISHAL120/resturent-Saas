/**
 * Payment service: capture, split payment, refunds and order balance.
 *
 * The order total is authoritative; payments only move the net paid amount.
 */
import { randomBytes } from "node:crypto"

import { Prisma } from "@prisma/client"

import { prisma } from "@/lib/prisma"
import { recordAudit, recordEvent } from "@/lib/platform/audit"
import type { ApiContext } from "@/lib/platform/auth"
import { AppError } from "@/lib/platform/errors"
import {
  findIdempotentResponse,
  hashRequest,
  storeIdempotentResponse,
} from "@/lib/platform/idempotency"
import {
  afterCursor,
  decodeCursor,
  encodeCursor,
  limitFrom,
} from "@/lib/platform/pagination"

import { notifyGuest } from "@/modules/messaging"
import { requireOrder, setPaymentStatusInTx } from "@/modules/orders"
import { publishNotificationCreated } from "@/modules/notifications"
import { publishRealtimeEvent } from "@/modules/realtime/events"

import {
  createPayment,
  findPayment,
  listPayments,
  orderPayments,
  refundedForPayment,
  sumsForOrder,
} from "./payments.repository"
import { balanceOf, paymentStatusFor, refundableOf } from "./payments.rules"

export type PaymentDto = {
  id: string
  orderId: string
  type: string
  method: string
  amountMinor: number
  tipMinor: number
  status: string
  reference: string
  parentPaymentId: string | null
  createdAt: Date
}

export type BalanceDto = {
  totalMinor: number
  paidMinor: number
  refundedMinor: number
  balanceMinor: number
}

export type CaptureResult = { payment: PaymentDto; balance: BalanceDto }

export type OrderPaymentsDto = BalanceDto & {
  orderId: string
  currency: string
  payments: PaymentDto[]
}

export type PaymentPage = { items: PaymentDto[]; nextCursor: string | null }

function referenceFor(): string {
  return "PAY-" + randomBytes(3).toString("hex").toUpperCase()
}

function actorRole(ctx: ApiContext): string {
  return ctx.member?.roles.join(",") ?? "Member"
}

function auditBase(ctx: ApiContext, requestId: string) {
  return {
    organizationId: ctx.tenant.id,
    actorId: ctx.user?.id ?? null,
    actorRole: actorRole(ctx),
    requestId,
  }
}

/**
 * Publish after the payment transaction commits. Reads the committed order so
 * the payload always reflects the stored payment status. Best effort only.
 */
export async function publishOrderPaymentStatus(
  organizationId: string,
  orderId: string,
  extra?: Record<string, unknown>,
): Promise<void> {
  try {
    const order = await prisma.order.findFirst({
      where: { id: orderId, organizationId },
      select: {
        id: true,
        publicReference: true,
        paymentStatus: true,
        status: true,
      },
    })
    if (!order) return
    publishRealtimeEvent({
      type: "order.payment_status_changed",
      organizationId,
      entity: { kind: "order", id: order.id },
      payload: {
        orderId: order.id,
        reference: order.publicReference,
        paymentStatus: order.paymentStatus,
        ...extra,
      },
    })
    if (order.status === "completed") {
      void publishNotificationCreated(
        organizationId,
        "order:" + order.id + ":completed",
        { type: "order_status", entityType: "Order", entityId: order.id },
      )
      if (order.paymentStatus === "paid") {
        void notifyGuest({
          organizationId,
          event: "order-status:" + order.id + ":completed",
          template: "order_status",
          orderId: order.id,
          data: {
            reference: order.publicReference,
            status: "completed",
          },
        })
      }
    }
  } catch {
    // Best effort: realtime must not affect the payment mutation.
  }
}

async function currentBalance(
  organizationId: string,
  orderId: string,
  totalMinor: number,
): Promise<BalanceDto> {
  const sums = await sumsForOrder(organizationId, orderId)
  return {
    totalMinor,
    paidMinor: sums.paidMinor,
    refundedMinor: sums.refundedMinor,
    balanceMinor: balanceOf(totalMinor, sums.netPaidMinor),
  }
}

export async function capturePayment(
  ctx: ApiContext,
  orderId: string,
  input: { method: "cash" | "card" | "wallet"; amountMinor: number; tipMinor?: number },
  idempotencyKey: string | undefined,
  requestId: string,
): Promise<CaptureResult> {
  if (!idempotencyKey || idempotencyKey.length < 8) {
    throw new AppError(
      "VALIDATION_ERROR",
      "An Idempotency-Key header of at least 8 characters is required.",
      { headers: { "Idempotency-Key": "Required" } },
    )
  }

  const route = "POST /api/v1/waiter/orders/" + orderId + "/payments"
  const requestHash = hashRequest(route, input)
  const existing = await findIdempotentResponse(ctx.tenant.id, idempotencyKey, route)
  if (existing) {
    if (existing.requestHash !== requestHash) {
      throw new AppError(
        "IDEMPOTENCY_CONFLICT",
        "This Idempotency-Key was used with a different request.",
      )
    }
    return existing.responseJson as unknown as CaptureResult
  }

  let result: CaptureResult
  try {
    result = await prisma.$transaction(
      async (tx) => {
        const order = await tx.order.findFirst({
          where: { id: orderId, organizationId: ctx.tenant.id },
          select: { id: true, totalMinor: true, status: true },
        })
        if (!order) throw new AppError("NOT_FOUND", "Order not found.")
        if (!["submitted", "accepted", "preparing", "ready", "served"].includes(order.status)) {
          throw new AppError("STATE_CONFLICT", "This order cannot take payments.")
        }

        const sums = await sumsForOrder(ctx.tenant.id, orderId, tx)
        const balance = balanceOf(order.totalMinor, sums.netPaidMinor)
        if (balance <= 0) {
          throw new AppError("STATE_CONFLICT", "This order is already settled.")
        }
        if (input.amountMinor > balance) {
          throw new AppError("VALIDATION_ERROR", "Amount exceeds the remaining balance.", {
            fields: { amountMinor: "Remaining balance is " + balance + " minor units." },
          })
        }

        const payment = await createPayment(tx, {
          organizationId: ctx.tenant.id,
          orderId,
          type: "payment",
          method: input.method,
          amountMinor: input.amountMinor,
          tipMinor: input.tipMinor ?? 0,
          reference: referenceFor(),
          createdById: ctx.user?.id ?? null,
        })

        const netPaid = sums.netPaidMinor + input.amountMinor
        const status = paymentStatusFor(order.totalMinor, netPaid, sums.refundedMinor > 0)
        await setPaymentStatusInTx(tx, ctx.tenant.id, orderId, status)

        await recordAudit(tx, {
          ...auditBase(ctx, requestId),
          action: "payment.captured",
          entityType: "Payment",
          entityId: payment.id,
          after: {
            orderId,
            method: input.method,
            amountMinor: input.amountMinor,
            paymentStatus: status,
          },
        })
        await recordEvent(tx, {
          organizationId: ctx.tenant.id,
          type: "payment.captured",
          aggregateType: "Order",
          aggregateId: orderId,
          payload: { paymentId: payment.id, amountMinor: input.amountMinor },
        })

        const nextBalance: BalanceDto = {
          totalMinor: order.totalMinor,
          paidMinor: sums.paidMinor + input.amountMinor,
          refundedMinor: sums.refundedMinor,
          balanceMinor: Math.max(0, balance - input.amountMinor),
        }

        const payload: CaptureResult = { payment, balance: nextBalance }
        await storeIdempotentResponse(tx, {
          organizationId: ctx.tenant.id,
          key: idempotencyKey,
          route,
          requestHash,
          response: payload,
        })
        return payload
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    )
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      const raced = await findIdempotentResponse(ctx.tenant.id, idempotencyKey, route)
      if (raced) {
        if (raced.requestHash !== requestHash) {
          throw new AppError(
            "IDEMPOTENCY_CONFLICT",
            "This Idempotency-Key was used with a different request.",
          )
        }
        return raced.responseJson as unknown as CaptureResult
      }
    }
    throw error
  }

  void publishOrderPaymentStatus(ctx.tenant.id, orderId, { source: "manual" })
  void notifyGuest({
    organizationId: ctx.tenant.id,
    event: "payment-receipt:" + result.payment.id,
    template: "payment_receipt",
    orderId,
    data: {
      amountMinor: input.amountMinor,
      method: input.method,
      receiptReference: result.payment.reference,
    },
  })
  return result
}

export async function refundPayment(
  ctx: ApiContext,
  paymentId: string,
  input: { amountMinor: number; reason: string },
  idempotencyKey: string | undefined,
  requestId: string,
): Promise<CaptureResult> {
  const key = idempotencyKey?.trim() || undefined
  if (key && key.length < 8) {
    throw new AppError(
      "VALIDATION_ERROR",
      "An Idempotency-Key header must be at least 8 characters.",
      { headers: { "Idempotency-Key": "Too short" } },
    )
  }

  const route = "POST /api/v1/admin/payments/" + paymentId + "/refund"
  const requestHash = key ? hashRequest(route, input) : ""
  if (key) {
    const existing = await findIdempotentResponse(ctx.tenant.id, key, route)
    if (existing) {
      if (existing.requestHash !== requestHash) {
        throw new AppError(
          "IDEMPOTENCY_CONFLICT",
          "This Idempotency-Key was used with a different request.",
        )
      }
      return existing.responseJson as unknown as CaptureResult
    }
  }

  let result: CaptureResult
  try {
    result = await prisma.$transaction(
      async (tx) => {
        const payment = await findPayment(ctx.tenant.id, paymentId, tx)
        if (!payment) throw new AppError("NOT_FOUND", "Payment not found.")
        if (payment.type !== "payment") {
          throw new AppError("STATE_CONFLICT", "Only a captured payment can be refunded.")
        }

        const alreadyRefunded = await refundedForPayment(ctx.tenant.id, payment.id, tx)
        const refundable = refundableOf(payment.amountMinor, alreadyRefunded)
        if (input.amountMinor > refundable) {
          throw new AppError("VALIDATION_ERROR", "Refund exceeds the refundable amount.", {
            fields: { amountMinor: "Refundable amount is " + refundable + " minor units." },
          })
        }

        const order = await tx.order.findFirst({
          where: { id: payment.orderId, organizationId: ctx.tenant.id },
          select: { id: true, totalMinor: true },
        })
        if (!order) throw new AppError("NOT_FOUND", "Order not found.")
        const sums = await sumsForOrder(ctx.tenant.id, payment.orderId, tx)

        const refund = await createPayment(tx, {
          organizationId: ctx.tenant.id,
          orderId: payment.orderId,
          type: "refund",
          method: payment.method as "cash" | "card" | "wallet" | "online",
          amountMinor: input.amountMinor,
          reference: referenceFor(),
          parentPaymentId: payment.id,
          createdById: ctx.user?.id ?? null,
        })

        const netPaid = sums.netPaidMinor - input.amountMinor
        const status = paymentStatusFor(order.totalMinor, netPaid, true)
        await setPaymentStatusInTx(tx, ctx.tenant.id, payment.orderId, status)

        await recordAudit(tx, {
          ...auditBase(ctx, requestId),
          action: "payment.refunded",
          entityType: "Payment",
          entityId: refund.id,
          after: {
            parentPaymentId: payment.id,
            amountMinor: input.amountMinor,
            reason: input.reason,
            paymentStatus: status,
          },
        })
        await recordEvent(tx, {
          organizationId: ctx.tenant.id,
          type: "payment.refunded",
          aggregateType: "Order",
          aggregateId: payment.orderId,
          payload: { paymentId: payment.id, amountMinor: input.amountMinor },
        })

        const payload: CaptureResult = {
          payment: refund,
          balance: {
            totalMinor: order.totalMinor,
            paidMinor: sums.paidMinor,
            refundedMinor: sums.refundedMinor + input.amountMinor,
            balanceMinor: balanceOf(order.totalMinor, netPaid),
          },
        }
        if (key) {
          await storeIdempotentResponse(tx, {
            organizationId: ctx.tenant.id,
            key,
            route,
            requestHash,
            response: payload,
          })
        }
        return payload
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    )
  } catch (error) {
    if (
      key &&
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      const raced = await findIdempotentResponse(ctx.tenant.id, key, route)
      if (raced) {
        if (raced.requestHash !== requestHash) {
          throw new AppError(
            "IDEMPOTENCY_CONFLICT",
            "This Idempotency-Key was used with a different request.",
          )
        }
        return raced.responseJson as unknown as CaptureResult
      }
    }
    throw error
  }

  void publishOrderPaymentStatus(ctx.tenant.id, result.payment.orderId, {
    source: "refund",
  })
  return result
}

export type OnlineCaptureResult = {
  paymentId: string | null
  paymentStatus: "unpaid" | "partial" | "paid" | "refunded"
  created: boolean
}

/**
 * Capture a provider-verified online payment into the manual ledger.
 *
 * The payment reference is derived from the attempt so replays (duplicate
 * webhooks, status polls) can never create a second captured row. The order
 * payment status is recomputed with the same rules as manual captures.
 */
export async function captureOnlinePaymentInTx(
  tx: Prisma.TransactionClient,
  input: {
    organizationId: string
    orderId: string
    attemptId: string
    amountMinor: number
  },
): Promise<OnlineCaptureResult> {
  const reference = "online:" + input.attemptId
  const existing = await tx.payment.findFirst({
    where: { organizationId: input.organizationId, reference },
    select: { id: true },
  })

  const order = await tx.order.findFirst({
    where: { id: input.orderId, organizationId: input.organizationId },
    select: { totalMinor: true },
  })
  if (!order) throw new AppError("NOT_FOUND", "Order not found.")

  const sums = await sumsForOrder(input.organizationId, input.orderId, tx)
  let paymentId = existing?.id ?? null
  let netPaid = sums.netPaidMinor

  if (!existing) {
    const payment = await createPayment(tx, {
      organizationId: input.organizationId,
      orderId: input.orderId,
      type: "payment",
      method: "online",
      amountMinor: input.amountMinor,
      reference,
      createdById: null,
    })
    paymentId = payment.id
    netPaid += input.amountMinor
  }

  const paymentStatus = paymentStatusFor(
    order.totalMinor,
    netPaid,
    sums.refundedMinor > 0,
  )
  await setPaymentStatusInTx(
    tx,
    input.organizationId,
    input.orderId,
    paymentStatus,
  )

  return { paymentId, paymentStatus, created: !existing }
}

export async function getOrderPayments(
  ctx: ApiContext,
  orderId: string,
): Promise<OrderPaymentsDto> {
  const order = await requireOrder(ctx.tenant.id, orderId)
  const payments = await orderPayments(ctx.tenant.id, orderId)
  const balance = await currentBalance(ctx.tenant.id, orderId, order.totalMinor)
  return {
    orderId,
    currency: order.currency,
    ...balance,
    payments,
  }
}

export async function listPaymentPage(
  ctx: ApiContext,
  filters: { orderId?: string; method?: string; limit?: number; cursor?: string },
): Promise<PaymentPage> {
  const limit = limitFrom(filters.limit)
  const cursor = decodeCursor(filters.cursor)
  const rows = await listPayments(ctx.tenant.id, filters, limit + 1, afterCursor(cursor))
  const hasMore = rows.length > limit
  const items = (hasMore ? rows.slice(0, limit) : rows) as PaymentDto[]
  const last = items[items.length - 1]
  return {
    items,
    nextCursor:
      hasMore && last ? encodeCursor({ createdAt: last.createdAt, id: last.id }) : null,
  }
}