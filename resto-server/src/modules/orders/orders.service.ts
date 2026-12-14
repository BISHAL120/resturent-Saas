/**
 * Order service: creation, pricing, lifecycle and kitchen-facing transitions.
 *
 * Prices always come from the catalog; the request only carries menu item ids
 * and quantities.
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
  findCustomerByVisitor,
  recomputeCustomerStatsInTx,
} from "@/modules/crm"
import { defaultBranchFor, ensureGuestSession } from "@/modules/floor"
import { deductForOrder, restoreForOrder } from "@/modules/inventory"
import { awardLoyaltyForOrderInTx } from "@/modules/loyalty"
import { notifyGuest } from "@/modules/messaging"
import { notifyOrderStatusInTx, publishNotificationCreated } from "@/modules/notifications"
import { assertTableQrToken } from "@/modules/qr-tokens"
import { publishRealtimeEvent } from "@/modules/realtime/events"
import { applyBps } from "@/lib/platform/money"
import {
  afterCursor,
  decodeCursor,
  encodeCursor,
  limitFrom,
} from "@/lib/platform/pagination"

import {
  addItemsToOrder,
  createOrder,
  findBranchRates,
  findGuestOrder,
  findMenuItems,
  findOrder,
  findOrderItem,
  findSessionForOrdering,
  listCustomerOrders,
  listOrders,
  openKitchenItems,
  updateOrder,
  updateOrderItem,
} from "./orders.repository"
import {
  canAccept,
  canCancel,
  canReadyItem,
  canServeItem,
  canStartItem,
  priceOrder,
  statusFromItems,
  type ItemStatus,
  type OrderStatus,
} from "./orders.rules"
import {
  canAssignDelivery,
  canCompleteDelivery,
  canDispatchDelivery,
  deliveryAddressSchema,
  deliveryFeeFor,
  meetsDeliveryMinimum,
  type DeliveryAddress,
  type DeliveryStatusValue,
} from "./orders.delivery"

export type OrderItemDto = {
  id: string
  menuItemId: string | null
  nameSnapshot: string
  unitPriceMinor: number
  quantity: number
  lineSubtotalMinor: number
  lineTaxMinor: number
  lineTotalMinor: number
  status: string
  station: string
  notes: string | null
  startedAt: Date | null
  readyAt: Date | null
  servedAt: Date | null
}

export type OrderDto = {
  id: string
  publicReference: string
  status: string
  paymentStatus: string
  channel: string
  branchId: string
  tableSessionId: string | null
  customerId: string | null
  note: string | null
  subtotalMinor: number
  taxMinor: number
  serviceChargeMinor: number
  tipMinor: number
  discountMinor: number
  deliveryFeeMinor: number
  totalMinor: number
  currency: string
  deliveryAddress: DeliveryAddress | null
  deliveryInstructions: string | null
  deliveryStatus: string | null
  deliveryAssigneeName: string | null
  deliveryAssignedAt: Date | null
  deliveryOutForDeliveryAt: Date | null
  deliveryDeliveredAt: Date | null
  placedAt: Date
  acceptedAt: Date | null
  readyAt: Date | null
  servedAt: Date | null
  completedAt: Date | null
  cancelledAt: Date | null
  cancelReason: string | null
  items: OrderItemDto[]
}

export type OrderPage = { items: OrderDto[]; nextCursor: string | null }

type ItemInput = { menuItemId: string; quantity: number; notes?: string }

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
 * Publish after the order transaction commits. Payloads carry only ids and
 * statuses already returned by the matching REST endpoint.
 */
export function publishOrderCreated(
  organizationId: string,
  order: OrderDto,
): void {
  publishRealtimeEvent({
    type: "order.created",
    organizationId,
    entity: { kind: "order", id: order.id },
    payload: {
      orderId: order.id,
      reference: order.publicReference,
      status: order.status,
      channel: order.channel,
      totalMinor: order.totalMinor,
      currency: order.currency,
      deliveryStatus: order.deliveryStatus,
      deliveryFeeMinor: order.deliveryFeeMinor,
    },
  })
  void publishNotificationCreated(
    organizationId,
    "order:" + order.id + ":" + order.status,
    { type: "order_status", entityType: "Order", entityId: order.id },
  )
}

/**
 * Guest-facing status messages are intentionally limited: accepted, ready,
 * served, completed and cancelled. Preparing and submitted do not notify.
 */
const GUEST_NOTIFIED_STATUSES = new Set([
  "accepted",
  "ready",
  "served",
  "completed",
  "cancelled",
])

export function publishOrderStatusChanged(
  organizationId: string,
  order: OrderDto,
  statusChanged: boolean,
): void {
  publishRealtimeEvent({
    type: "order.status_changed",
    organizationId,
    entity: { kind: "order", id: order.id },
    payload: {
      orderId: order.id,
      reference: order.publicReference,
      status: order.status,
      deliveryStatus: order.deliveryStatus,
      deliveryAssigneeName: order.deliveryAssigneeName,
    },
  })
  if (statusChanged) {
    void publishNotificationCreated(
      organizationId,
      "order:" + order.id + ":" + order.status,
      { type: "order_status", entityType: "Order", entityId: order.id },
    )
    if (GUEST_NOTIFIED_STATUSES.has(order.status)) {
      void notifyGuest({
        organizationId,
        event: "order-status:" + order.id + ":" + order.status,
        template: "order_status",
        orderId: order.id,
        data: { reference: order.publicReference, status: order.status },
      })
    }
  }
}

/**
 * Delivery transitions are visible to staff even when the kitchen OrderStatus
 * does not change (out-for-delivery keeps the order `ready`).
 */
export function publishDeliveryUpdated(
  organizationId: string,
  order: OrderDto,
): void {
  publishRealtimeEvent({
    type: "delivery.updated",
    organizationId,
    entity: { kind: "order", id: order.id },
    payload: {
      orderId: order.id,
      reference: order.publicReference,
      status: order.status,
      deliveryStatus: order.deliveryStatus,
      deliveryAssigneeName: order.deliveryAssigneeName,
    },
  })
}

function referenceFor(): string {
  return "ORD-" + randomBytes(3).toString("hex").toUpperCase()
}

async function priceItems(
  organizationId: string,
  branchId: string,
  items: readonly ItemInput[],
  channel: "dine_in" | "takeaway" | "delivery" = "dine_in",
) {
  const branch = await findBranchRates(organizationId, branchId)
  if (!branch) throw new AppError("NOT_FOUND", "Branch not found.")
  if (channel === "delivery" && !branch.deliveryEnabled) {
    throw new AppError(
      "STATE_CONFLICT",
      "Delivery is not available at this branch.",
    )
  }

  const uniqueIds = [...new Set(items.map((item) => item.menuItemId))]
  const menuItems = await findMenuItems(organizationId, uniqueIds)
  const byId = new Map(menuItems.map((item) => [item.id, item]))

  if (menuItems.length !== uniqueIds.length) {
    throw new AppError("NOT_FOUND", "One of the menu items was not found.")
  }

  const now = new Date()
  const lines = items.map((line) => {
    const menuItem = byId.get(line.menuItemId)
    if (!menuItem) throw new AppError("NOT_FOUND", "One of the menu items was not found.")
    if (!menuItem.available || (menuItem.soldOutUntil && menuItem.soldOutUntil > now)) {
      throw new AppError(
        "STATE_CONFLICT",
        menuItem.name + " is not available right now.",
      )
    }
    return {
      menuItemId: menuItem.id,
      name: menuItem.name,
      station: menuItem.station,
      unitPriceMinor: menuItem.priceMinor,
      quantity: line.quantity,
      notes: line.notes,
    }
  })

  const subtotalMinor = lines.reduce(
    (sum, line) => sum + line.unitPriceMinor * line.quantity,
    0,
  )
  const deliveryFeeMinor =
    channel === "delivery" ? deliveryFeeFor(subtotalMinor, branch) : 0

  return {
    branch,
    totals: priceOrder(lines, branch, 0, 0, deliveryFeeMinor),
  }
}

export async function createWaiterOrder(
  ctx: ApiContext,
  input: {
    tableSessionId: string
    items: ItemInput[]
    note?: string
  },
  idempotencyKey: string | undefined,
  requestId: string,
): Promise<OrderDto> {
  if (!idempotencyKey || idempotencyKey.length < 8) {
    throw new AppError(
      "VALIDATION_ERROR",
      "An Idempotency-Key header of at least 8 characters is required.",
      { headers: { "Idempotency-Key": "Required" } },
    )
  }

  const route = "POST /api/v1/waiter/orders"
  const requestHash = hashRequest(route, input)
  const existing = await findIdempotentResponse(ctx.tenant.id, idempotencyKey, route)
  if (existing) {
    if (existing.requestHash !== requestHash) {
      throw new AppError(
        "IDEMPOTENCY_CONFLICT",
        "This Idempotency-Key was used with a different request.",
      )
    }
    return existing.responseJson as unknown as OrderDto
  }

  const session = await findSessionForOrdering(ctx.tenant.id, input.tableSessionId)
  if (!session) {
    throw new AppError("NOT_FOUND", "Open table session not found.")
  }

  const { branch, totals } = await priceItems(
    ctx.tenant.id,
    session.table.branchId,
    input.items,
  )
  if (!branch.acceptingOrders) {
    throw new AppError("STATE_CONFLICT", "The restaurant is not accepting orders.")
  }

  let order: OrderDto
  try {
    order = await prisma.$transaction(async (tx) => {
      const created = await createOrder(tx, {
        organizationId: ctx.tenant.id,
        branchId: session.table.branchId,
        publicReference: referenceFor(),
        channel: "dine_in",
        tableSessionId: session.id,
        createdById: ctx.user?.id ?? null,
        note: input.note,
        subtotalMinor: totals.subtotalMinor,
        taxMinor: totals.taxMinor,
        serviceChargeMinor: totals.serviceChargeMinor,
        discountMinor: 0,
        tipMinor: 0,
        totalMinor: totals.totalMinor,
        items: totals.lines.map((line) => ({
          organizationId: ctx.tenant.id,
          menuItemId: line.menuItemId,
          nameSnapshot: line.nameSnapshot,
          unitPriceMinor: line.unitPriceMinor,
          quantity: line.quantity,
          lineSubtotalMinor: line.lineSubtotalMinor,
          lineTaxMinor: line.lineTaxMinor,
          lineTotalMinor: line.lineTotalMinor,
          station: line.station,
          notes: line.notes,
        })),
      })

      await recordAudit(tx, {
        ...auditBase(ctx, requestId),
        action: "order.created",
        entityType: "Order",
        entityId: created.id,
        after: {
          publicReference: created.publicReference,
          totalMinor: created.totalMinor,
          items: created.items.length,
        },
      })
      await recordEvent(tx, {
        organizationId: ctx.tenant.id,
        type: "order.created",
        aggregateType: "Order",
        aggregateId: created.id,
        payload: {
          publicReference: created.publicReference,
          tableSessionId: session.id,
          totalMinor: created.totalMinor,
        },
      })
      await notifyOrderStatusInTx(tx, {
        organizationId: ctx.tenant.id,
        orderId: created.id,
        reference: created.publicReference,
        status: "submitted",
        tableLabel: session.table.label,
      })
      await storeIdempotentResponse(tx, {
        organizationId: ctx.tenant.id,
        key: idempotencyKey,
        route,
        requestHash,
        response: created,
      })

      return created as OrderDto
    })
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
        return raced.responseJson as unknown as OrderDto
      }
    }
    throw error
  }

  publishOrderCreated(ctx.tenant.id, order)
  return order
}

export async function addOrderItems(
  ctx: ApiContext,
  orderId: string,
  input: { items: ItemInput[]; note?: string },
  requestId: string,
): Promise<OrderDto> {
  const order = await findOrder(ctx.tenant.id, orderId)
  if (!order) throw new AppError("NOT_FOUND", "Order not found.")
  if (!["submitted", "accepted", "preparing"].includes(order.status)) {
    throw new AppError("STATE_CONFLICT", "This order can no longer be changed.")
  }

  const branchId = await branchIdForOrder(ctx.tenant.id, order)
  const { branch, totals } = await priceItems(
    ctx.tenant.id,
    branchId,
    input.items,
    order.channel as "dine_in" | "takeaway" | "delivery",
  )

  const subtotalMinor = order.subtotalMinor + totals.subtotalMinor
  const taxMinor = order.taxMinor + totals.taxMinor
  const serviceChargeMinor = applyBps(subtotalMinor, branch.serviceChargeBps)
  const deliveryFeeMinor =
    order.channel === "delivery"
      ? deliveryFeeFor(subtotalMinor, branch)
      : 0
  const totalMinor = Math.max(
    0,
    subtotalMinor +
      taxMinor +
      serviceChargeMinor +
      order.tipMinor +
      deliveryFeeMinor -
      order.discountMinor,
  )

  const updated = await prisma.$transaction(async (tx) => {
    const result = await addItemsToOrder(
      tx,
      ctx.tenant.id,
      orderId,
      totals.lines.map((line) => ({
        organizationId: ctx.tenant.id,
        menuItemId: line.menuItemId,
        nameSnapshot: line.nameSnapshot,
        unitPriceMinor: line.unitPriceMinor,
        quantity: line.quantity,
        lineSubtotalMinor: line.lineSubtotalMinor,
        lineTaxMinor: line.lineTaxMinor,
        lineTotalMinor: line.lineTotalMinor,
        station: line.station,
        notes: line.notes,
      })),
      { subtotalMinor, taxMinor, serviceChargeMinor, deliveryFeeMinor, totalMinor },
    )
    await recordAudit(tx, {
      ...auditBase(ctx, requestId),
      action: "order.items.added",
      entityType: "Order",
      entityId: orderId,
      after: { items: totals.lines.length, totalMinor },
    })
    return result
  })
  return updated as OrderDto
}

export async function serveItem(
  ctx: ApiContext,
  orderId: string,
  itemId: string,
  requestId: string,
): Promise<OrderDto> {
  const item = await findOrderItem(ctx.tenant.id, itemId)
  if (!item || item.orderId !== orderId) {
    throw new AppError("NOT_FOUND", "Order item not found.")
  }
  if (!canServeItem(item.status as ItemStatus)) {
    throw new AppError("STATE_CONFLICT", "Only a ready item can be served.")
  }

  const beforeStatus = item.order.status

  await prisma.$transaction(async (tx) => {
    await updateOrderItem(ctx.tenant.id, orderId, itemId, {
      status: "served",
      servedAt: new Date(),
    }, tx)
    await recordAudit(tx, {
      ...auditBase(ctx, requestId),
      action: "order.item.served",
      entityType: "OrderItem",
      entityId: itemId,
      after: { status: "served" },
    })
    await recordEvent(tx, {
      organizationId: ctx.tenant.id,
      type: "order.item.served",
      aggregateType: "Order",
      aggregateId: orderId,
      payload: { itemId },
    })
    await syncOrderStatusInTx(ctx.tenant.id, orderId, tx)
  })

  const updated = await requireOrder(ctx.tenant.id, orderId)
  publishOrderStatusChanged(
    ctx.tenant.id,
    updated,
    updated.status !== beforeStatus,
  )
  return updated
}

export async function acceptOrder(
  ctx: ApiContext,
  orderId: string,
  requestId: string,
): Promise<OrderDto> {
  const order = await requireOrder(ctx.tenant.id, orderId)
  if (!canAccept(order.status as OrderStatus)) {
    throw new AppError("STATE_CONFLICT", "Only a submitted order can be accepted.")
  }

  await prisma.$transaction(async (tx) => {
    await updateOrder(ctx.tenant.id, orderId, {
      status: "accepted",
      acceptedAt: new Date(),
      version: { increment: 1 },
    }, undefined, tx)
    await recordAudit(tx, {
      ...auditBase(ctx, requestId),
      action: "order.accepted",
      entityType: "Order",
      entityId: orderId,
      before: { status: order.status },
      after: { status: "accepted" },
    })
    await recordEvent(tx, {
      organizationId: ctx.tenant.id,
      type: "order.accepted",
      aggregateType: "Order",
      aggregateId: orderId,
      payload: { publicReference: order.publicReference },
    })
    await notifyOrderStatusInTx(tx, {
      organizationId: ctx.tenant.id,
      orderId,
      reference: order.publicReference,
      status: "accepted",
    })
    await deductForOrder(tx, ctx.tenant.id, orderId, ctx.user?.id ?? null)
  })

  const updated = await requireOrder(ctx.tenant.id, orderId)
  publishOrderStatusChanged(ctx.tenant.id, updated, true)
  return updated
}

export async function cancelOrder(
  ctx: ApiContext,
  orderId: string,
  reason: string,
  requestId: string,
): Promise<OrderDto> {
  const order = await requireOrder(ctx.tenant.id, orderId)
  if (!canCancel(order.status as OrderStatus)) {
    throw new AppError("STATE_CONFLICT", "This order can no longer be cancelled.")
  }

  await prisma.$transaction(async (tx) => {
    await updateOrder(ctx.tenant.id, orderId, {
      status: "cancelled",
      cancelledAt: new Date(),
      cancelReason: reason,
      version: { increment: 1 },
    }, undefined, tx)
    await tx.orderItem.updateMany({
      where: { orderId, organizationId: ctx.tenant.id, status: { not: "served" } },
      data: { status: "cancelled" },
    })
    await recordAudit(tx, {
      ...auditBase(ctx, requestId),
      action: "order.cancelled",
      entityType: "Order",
      entityId: orderId,
      before: { status: order.status },
      after: { status: "cancelled", reason },
    })
    await recordEvent(tx, {
      organizationId: ctx.tenant.id,
      type: "order.cancelled",
      aggregateType: "Order",
      aggregateId: orderId,
      payload: { reason },
    })
    await notifyOrderStatusInTx(tx, {
      organizationId: ctx.tenant.id,
      orderId,
      reference: order.publicReference,
      status: "cancelled",
    })
    await restoreForOrder(tx, ctx.tenant.id, orderId, ctx.user?.id ?? null)
  })

  const updated = await requireOrder(ctx.tenant.id, orderId)
  publishOrderStatusChanged(ctx.tenant.id, updated, true)
  return updated
}

/**
 * Delivery staff flow. `ready` stays the kitchen status while the order is
 * out for delivery; delivering it moves the order to `completed`.
 */
async function requireDeliveryOrder(
  organizationId: string,
  orderId: string,
): Promise<OrderDto> {
  const order = await requireOrder(organizationId, orderId)
  if (order.channel !== "delivery") {
    throw new AppError("STATE_CONFLICT", "This order is not a delivery order.")
  }
  return order
}

function deliveryStatusOf(order: OrderDto): DeliveryStatusValue | null {
  return (order.deliveryStatus as DeliveryStatusValue | null) ?? null
}

/** Publish after commit: staff realtime plus the guest status message. */
function publishDeliveryStatus(
  organizationId: string,
  order: OrderDto,
  status: "out_for_delivery" | "delivered",
): void {
  publishDeliveryUpdated(organizationId, order)
  publishOrderStatusChanged(organizationId, order, false)
  void publishNotificationCreated(
    organizationId,
    "order:" + order.id + ":" + status,
    { type: "order_status", entityType: "Order", entityId: order.id },
  )
  void notifyGuest({
    organizationId,
    event: "order-delivery:" + order.id + ":" + status,
    template: "order_status",
    orderId: order.id,
    data: { reference: order.publicReference, status },
  })
}

export async function assignDelivery(
  ctx: ApiContext,
  orderId: string,
  assigneeName: string,
  requestId: string,
): Promise<OrderDto> {
  const order = await requireDeliveryOrder(ctx.tenant.id, orderId)
  if (!canAssignDelivery(order.status, deliveryStatusOf(order))) {
    throw new AppError(
      "STATE_CONFLICT",
      "A courier cannot be assigned to this order.",
    )
  }

  const name = assigneeName.trim()
  await prisma.$transaction(async (tx) => {
    const changed = await updateOrder(
      ctx.tenant.id,
      orderId,
      {
        deliveryStatus: "assigned",
        deliveryAssigneeName: name,
        deliveryAssignedAt: new Date(),
        version: { increment: 1 },
      },
      ["submitted", "accepted", "preparing", "ready"],
      tx,
    )
    if (changed === 0) {
      throw new AppError("STATE_CONFLICT", "The order changed. Please retry.")
    }
    await recordAudit(tx, {
      ...auditBase(ctx, requestId),
      action: "delivery.assigned",
      entityType: "Order",
      entityId: orderId,
      before: { deliveryStatus: order.deliveryStatus },
      after: { deliveryStatus: "assigned", assigneeName: name },
    })
    await recordEvent(tx, {
      organizationId: ctx.tenant.id,
      type: "delivery.assigned",
      aggregateType: "Order",
      aggregateId: orderId,
      payload: { assigneeName: name },
    })
  })

  const updated = await requireOrder(ctx.tenant.id, orderId)
  publishDeliveryUpdated(ctx.tenant.id, updated)
  publishOrderStatusChanged(ctx.tenant.id, updated, false)
  return updated
}

export async function dispatchDelivery(
  ctx: ApiContext,
  orderId: string,
  requestId: string,
): Promise<OrderDto> {
  const order = await requireDeliveryOrder(ctx.tenant.id, orderId)
  if (!canDispatchDelivery(order.status, deliveryStatusOf(order))) {
    throw new AppError(
      "STATE_CONFLICT",
      "Only a ready, assigned delivery order can leave the restaurant.",
    )
  }

  await prisma.$transaction(async (tx) => {
    const changed = await updateOrder(
      ctx.tenant.id,
      orderId,
      {
        deliveryStatus: "out_for_delivery",
        deliveryOutForDeliveryAt: new Date(),
        version: { increment: 1 },
      },
      ["ready"],
      tx,
    )
    if (changed === 0) {
      throw new AppError("STATE_CONFLICT", "The order changed. Please retry.")
    }
    await recordAudit(tx, {
      ...auditBase(ctx, requestId),
      action: "delivery.out_for_delivery",
      entityType: "Order",
      entityId: orderId,
      before: { deliveryStatus: order.deliveryStatus },
      after: { deliveryStatus: "out_for_delivery" },
    })
    await recordEvent(tx, {
      organizationId: ctx.tenant.id,
      type: "delivery.out_for_delivery",
      aggregateType: "Order",
      aggregateId: orderId,
      payload: { publicReference: order.publicReference },
    })
    await notifyOrderStatusInTx(tx, {
      organizationId: ctx.tenant.id,
      orderId,
      reference: order.publicReference,
      status: "out_for_delivery",
    })
  })

  const updated = await requireOrder(ctx.tenant.id, orderId)
  publishDeliveryStatus(ctx.tenant.id, updated, "out_for_delivery")
  return updated
}

export async function deliverOrder(
  ctx: ApiContext,
  orderId: string,
  requestId: string,
): Promise<OrderDto> {
  const order = await requireDeliveryOrder(ctx.tenant.id, orderId)
  if (!canCompleteDelivery(order.status, deliveryStatusOf(order))) {
    throw new AppError(
      "STATE_CONFLICT",
      "Only an out-for-delivery order can be marked delivered.",
    )
  }

  await prisma.$transaction(async (tx) => {
    const changed = await updateOrder(
      ctx.tenant.id,
      orderId,
      {
        status: "completed",
        completedAt: new Date(),
        deliveryStatus: "delivered",
        deliveryDeliveredAt: new Date(),
        version: { increment: 1 },
      },
      ["ready"],
      tx,
    )
    if (changed === 0) {
      throw new AppError("STATE_CONFLICT", "The order changed. Please retry.")
    }
    await recordAudit(tx, {
      ...auditBase(ctx, requestId),
      action: "delivery.delivered",
      entityType: "Order",
      entityId: orderId,
      before: { status: order.status, deliveryStatus: order.deliveryStatus },
      after: { status: "completed", deliveryStatus: "delivered" },
    })
    await recordEvent(tx, {
      organizationId: ctx.tenant.id,
      type: "delivery.delivered",
      aggregateType: "Order",
      aggregateId: orderId,
      payload: { publicReference: order.publicReference },
    })
    await notifyOrderStatusInTx(tx, {
      organizationId: ctx.tenant.id,
      orderId,
      reference: order.publicReference,
      status: "delivered",
    })
    if (order.customerId) {
      await recomputeCustomerStatsInTx(tx, ctx.tenant.id, order.customerId)
      await awardLoyaltyForOrderInTx(
        tx,
        ctx.tenant.id,
        orderId,
        order.customerId,
      )
    }
  })

  const updated = await requireOrder(ctx.tenant.id, orderId)
  publishDeliveryStatus(ctx.tenant.id, updated, "delivered")
  return updated
}

export async function listOrderPage(
  ctx: ApiContext,
  filters: {
    status?: string
    tableSessionId?: string
    limit?: number
    cursor?: string
  },
): Promise<OrderPage> {
  const limit = limitFrom(filters.limit)
  const cursor = decodeCursor(filters.cursor)
  const rows = await listOrders(
    ctx.tenant.id,
    filters,
    limit + 1,
    afterCursor(cursor),
  )
  const hasMore = rows.length > limit
  const items = (hasMore ? rows.slice(0, limit) : rows) as OrderDto[]
  const last = items[items.length - 1]
  return {
    items,
    nextCursor:
      hasMore && last
        ? encodeCursor({ createdAt: last.placedAt, id: last.id })
        : null,
  }
}

export async function getOrder(
  ctx: ApiContext,
  orderId: string,
): Promise<OrderDto> {
  return requireOrder(ctx.tenant.id, orderId)
}

export async function requireOrder(
  organizationId: string,
  orderId: string,
): Promise<OrderDto> {
  const order = await findOrder(organizationId, orderId)
  if (!order) throw new AppError("NOT_FOUND", "Order not found.")
  return order as OrderDto
}

/** Recompute the order status from its items (used by service and kitchen). */
export async function syncOrderStatusInTx(
  organizationId: string,
  orderId: string,
  tx: Prisma.TransactionClient,
): Promise<void> {
  const order = await tx.order.findFirst({
    where: { id: orderId, organizationId },
    select: {
      id: true,
      publicReference: true,
      status: true,
      paymentStatus: true,
      customerId: true,
      readyAt: true,
      servedAt: true,
    },
  })
  if (!order || order.status === "cancelled" || order.status === "completed") {
    return
  }

  const rows = await tx.orderItem.findMany({
    where: { organizationId, orderId },
    select: { status: true },
  })
  const next = statusFromItems(rows.map((row) => row.status as ItemStatus))
  if (!next) return

  const completed = next === "served" && order.paymentStatus === "paid"
  if (next === order.status && !completed) return

  await tx.order.updateMany({
    where: { id: orderId, organizationId },
    data: {
      status: completed ? "completed" : next,
      readyAt:
        next === "ready" && !order.readyAt ? new Date() : undefined,
      servedAt:
        next === "served" && !order.servedAt ? new Date() : undefined,
      completedAt: completed ? new Date() : undefined,
      version: { increment: 1 },
    },
  })

  await notifyOrderStatusInTx(tx, {
    organizationId,
    orderId,
    reference: order.publicReference,
    status: completed ? "completed" : next,
  })

  if (completed && order.customerId) {
    await recomputeCustomerStatsInTx(tx, organizationId, order.customerId)
    await awardLoyaltyForOrderInTx(tx, organizationId, orderId, order.customerId)
  }
}

export type GuestOrderRow = NonNullable<Awaited<ReturnType<typeof findGuestOrder>>>

export function getGuestOrder(
  organizationId: string,
  reference: string,
): Promise<GuestOrderRow | null> {
  return findGuestOrder(organizationId, reference)
}

export type GuestOrderHistoryItem = {
  menuItemId: string | null
  name: string
  quantity: number
  lineTotalMinor: number
  currentPriceMinor: number | null
  available: boolean
}

export type GuestOrderHistoryOrder = {
  reference: string
  status: string
  paymentStatus: string
  channel: string
  placedAt: Date
  totalMinor: number
  discountMinor: number
  currency: string
  itemCount: number
  items: GuestOrderHistoryItem[]
}

export type GuestOrderHistoryPage = {
  items: GuestOrderHistoryOrder[]
  nextCursor: string | null
  totalOrders: number
}

/**
 * Order history for the customer linked to a visitor. It never returns guest
 * contact details, tokens or another visitor's orders.
 */
export async function getGuestOrderHistory(
  organizationId: string,
  visitorId: string,
  filters: { limit?: number; cursor?: string },
): Promise<GuestOrderHistoryPage> {
  const customer = await findCustomerByVisitor(organizationId, visitorId)
  if (!customer) return { items: [], nextCursor: null, totalOrders: 0 }

  const limit = limitFrom(filters.limit)
  const cursor = decodeCursor(filters.cursor)
  const [totalOrders, rows] = await Promise.all([
    prisma.order.count({ where: { organizationId, customerId: customer.id } }),
    listCustomerOrders(
      organizationId,
      customer.id,
      limit + 1,
      afterCursor(cursor),
    ),
  ])
  const hasMore = rows.length > limit
  const page = hasMore ? rows.slice(0, limit) : rows
  const now = new Date()

  const items: GuestOrderHistoryOrder[] = page.map((row) => ({
    reference: row.publicReference,
    status: row.status,
    paymentStatus: row.paymentStatus,
    channel: row.channel,
    placedAt: row.placedAt,
    totalMinor: row.totalMinor,
    discountMinor: row.discountMinor,
    currency: row.currency,
    itemCount: row.items.reduce((sum, item) => sum + item.quantity, 0),
    items: row.items.map((item) => ({
      menuItemId: item.menuItemId,
      name: item.nameSnapshot,
      quantity: item.quantity,
      lineTotalMinor: item.lineTotalMinor,
      currentPriceMinor: item.menuItem?.priceMinor ?? null,
      available: Boolean(
        item.menuItem &&
          item.menuItem.available &&
          !(item.menuItem.soldOutUntil && item.menuItem.soldOutUntil > now),
      ),
    })),
  }))

  const last = page[page.length - 1]
  return {
    items,
    nextCursor:
      hasMore && last
        ? encodeCursor({ createdAt: last.createdAt, id: last.id })
        : null,
    totalOrders,
  }
}

export type StorefrontQuote = {
  branchId: string
  currency: string
  subtotalMinor: number
  taxMinor: number
  serviceChargeMinor: number
  deliveryFeeMinor: number
  totalMinor: number
  deliveryEnabled: boolean
  deliveryMinOrderMinor: number
  deliveryFreeAboveMinor: number | null
  deliveryEtaMinutes: number | null
  meetsDeliveryMinimum: boolean
  lines: Array<{
    menuItemId: string
    name: string
    quantity: number
    unitPriceMinor: number
    lineTotalMinor: number
  }>
}

async function storefrontBranch(
  organizationId: string,
  tableId?: string,
): Promise<{ branchId: string }> {
  if (tableId) {
    const table = await prisma.table.findFirst({
      where: { id: tableId, organizationId },
      select: { branchId: true },
    })
    if (!table) throw new AppError("NOT_FOUND", "Table not found.")
    return { branchId: table.branchId }
  }
  const fallback = await defaultBranchFor(organizationId)
  return { branchId: fallback.id }
}

export async function quoteStorefrontOrder(
  ctx: ApiContext,
  input: {
    tableId?: string
    channel?: "dine_in" | "takeaway" | "delivery"
    items: ItemInput[]
  },
): Promise<StorefrontQuote> {
  const channel = input.channel ?? (input.tableId ? "dine_in" : "takeaway")
  const branchRef = await storefrontBranch(ctx.tenant.id, input.tableId)
  const { branch, totals } = await priceItems(
    ctx.tenant.id,
    branchRef.branchId,
    input.items,
    channel,
  )
  return {
    branchId: branchRef.branchId,
    currency: branch.currency,
    subtotalMinor: totals.subtotalMinor,
    taxMinor: totals.taxMinor,
    serviceChargeMinor: totals.serviceChargeMinor,
    deliveryFeeMinor: totals.deliveryFeeMinor,
    totalMinor: totals.totalMinor,
    deliveryEnabled: branch.deliveryEnabled,
    deliveryMinOrderMinor: branch.deliveryMinOrderMinor,
    deliveryFreeAboveMinor: branch.deliveryFreeAboveMinor,
    deliveryEtaMinutes: branch.deliveryEtaMinutes,
    meetsDeliveryMinimum:
      channel === "delivery"
        ? meetsDeliveryMinimum(
            totals.subtotalMinor,
            branch.deliveryMinOrderMinor,
          )
        : true,
    lines: totals.lines.map((line) => ({
      menuItemId: line.menuItemId,
      name: line.nameSnapshot,
      quantity: line.quantity,
      unitPriceMinor: line.unitPriceMinor,
      lineTotalMinor: line.lineTotalMinor,
    })),
  }
}

export function createStorefrontOrder(
  ctx: ApiContext,
  input: {
    channel?: "dine_in" | "takeaway" | "delivery"
    tableId?: string
    qrToken?: string
    items: ItemInput[]
    customerId?: string | null
    guestName?: string
    guestPhone?: string
    note?: string
    discountMinor?: number
    deliveryAddress?: DeliveryAddress
    deliveryInstructions?: string
  },
  guestTokenHash: string,
  requestId: string,
  tx?: Prisma.TransactionClient,
): Promise<OrderDto> {
  const run = async (db: Prisma.TransactionClient): Promise<OrderDto> => {
  const channel = input.channel ?? (input.tableId ? "dine_in" : "takeaway")
  let branchId: string
  let sessionId: string | null = null
  let deliveryAddress: DeliveryAddress | undefined

  if (channel === "dine_in") {
    if (!input.tableId) {
      throw new AppError(
        "VALIDATION_ERROR",
        "Dine-in orders need a table.",
        { fields: { tableId: "Dine-in requires a table." } },
      )
    }
    // A scanned QR binds the order to its table. The token is verified again
    // here, not just at checkout, so a guest cannot swap tableId for another
    // table while reusing an old (or absent) token.
    if (input.qrToken) {
      await assertTableQrToken(ctx.tenant.id, input.tableId, input.qrToken)
    }
    const guest = await ensureGuestSession(ctx.tenant.id, input.tableId)
    branchId = guest.branchId
    sessionId = guest.sessionId
  } else {
    if (channel === "delivery") {
      if (input.tableId) {
        throw new AppError(
          "VALIDATION_ERROR",
          "Delivery orders cannot include a table.",
          { fields: { tableId: "Remove the table for delivery orders." } },
        )
      }
      if (!input.guestPhone?.trim()) {
        throw new AppError(
          "VALIDATION_ERROR",
          "A phone number is required for delivery.",
          { fields: { guestPhone: "Add a phone number for the courier." } },
        )
      }
      const parsed = deliveryAddressSchema.safeParse(input.deliveryAddress)
      if (!parsed.success) {
        const fields: Record<string, string> = {}
        for (const issue of parsed.error.issues) {
          fields["deliveryAddress." + (issue.path.join(".") || "address")] =
            issue.message
        }
        throw new AppError(
          "VALIDATION_ERROR",
          "Add a valid delivery address.",
          { fields },
        )
      }
      deliveryAddress = parsed.data
    }
    branchId = (await defaultBranchFor(ctx.tenant.id)).id
  }

  const { branch, totals } = await priceItems(
    ctx.tenant.id,
    branchId,
    input.items,
    channel,
  )
  if (!branch.acceptingOrders) {
    throw new AppError("STATE_CONFLICT", "The restaurant is not accepting orders.")
  }
  if (
    channel === "delivery" &&
    !meetsDeliveryMinimum(totals.subtotalMinor, branch.deliveryMinOrderMinor)
  ) {
    throw new AppError(
      "STATE_CONFLICT",
      "The order is below the delivery minimum.",
      {
        fields: {
          items:
            "Delivery minimum is " + branch.deliveryMinOrderMinor + " minor units.",
        },
        minimumMinor: branch.deliveryMinOrderMinor,
      },
    )
  }
  const discountMinor = Math.min(
    totals.subtotalMinor,
    Math.max(0, input.discountMinor ?? 0),
  )

  const created = await createOrder(db, {
      organizationId: ctx.tenant.id,
      branchId,
      channel,
      publicReference: referenceFor(),
      tableSessionId: sessionId,
      createdById: null,
      customerId: input.customerId,
      guestName: input.guestName,
      guestPhone: input.guestPhone,
      guestTokenHash,
      note: input.note,
      subtotalMinor: totals.subtotalMinor,
      taxMinor: totals.taxMinor,
      serviceChargeMinor: totals.serviceChargeMinor,
      discountMinor,
      tipMinor: 0,
      deliveryFeeMinor: totals.deliveryFeeMinor,
      totalMinor: Math.max(0, totals.totalMinor - discountMinor),
      deliveryAddress,
      deliveryInstructions: input.deliveryInstructions,
      deliveryStatus: channel === "delivery" ? "pending" : undefined,
      items: totals.lines.map((line) => ({
        organizationId: ctx.tenant.id,
        menuItemId: line.menuItemId,
        nameSnapshot: line.nameSnapshot,
        unitPriceMinor: line.unitPriceMinor,
        quantity: line.quantity,
        lineSubtotalMinor: line.lineSubtotalMinor,
        lineTaxMinor: line.lineTaxMinor,
        lineTotalMinor: line.lineTotalMinor,
        station: line.station,
        notes: line.notes,
      })),
    })

  await recordAudit(db, {
    organizationId: ctx.tenant.id,
    actorId: null,
    actorRole: "Guest",
    action: "order.created",
    entityType: "Order",
    entityId: created.id,
    after: { publicReference: created.publicReference, totalMinor: created.totalMinor },
    requestId,
  })
  await recordEvent(db, {
    organizationId: ctx.tenant.id,
    type: "order.created",
    aggregateType: "Order",
    aggregateId: created.id,
    payload: {
      publicReference: created.publicReference,
      channel,
      totalMinor: created.totalMinor,
      deliveryStatus: created.deliveryStatus,
    },
  })
  await notifyOrderStatusInTx(db, {
    organizationId: ctx.tenant.id,
    orderId: created.id,
    reference: created.publicReference,
    status: "submitted",
  })
  return created as OrderDto
  }

  if (tx) return run(tx)
  return prisma.$transaction(run)
}

/** Called by the payments module inside its transaction. */
export async function setPaymentStatusInTx(
  tx: Prisma.TransactionClient,
  organizationId: string,
  orderId: string,
  paymentStatus: "unpaid" | "partial" | "paid" | "refunded",
): Promise<void> {
  const order = await tx.order.findFirst({
    where: { id: orderId, organizationId },
    select: {
      status: true,
      servedAt: true,
      customerId: true,
      publicReference: true,
    },
  })
  if (!order) throw new AppError("NOT_FOUND", "Order not found.")

  const completed =
    paymentStatus === "paid" && order.status === "served"
  await tx.order.updateMany({
    where: { id: orderId, organizationId },
    data: {
      paymentStatus,
      status: completed ? "completed" : undefined,
      completedAt: completed ? new Date() : undefined,
      version: { increment: 1 },
    },
  })

  if (completed && order.customerId) {
    await recomputeCustomerStatsInTx(tx, organizationId, order.customerId)
    await awardLoyaltyForOrderInTx(tx, organizationId, orderId, order.customerId)
  }
  if (completed) {
    await notifyOrderStatusInTx(tx, {
      organizationId,
      orderId,
      reference: order.publicReference,
      status: "completed",
    })
  }
}

/** Kitchen display source: open items joined with their order and table. */
export async function listOpenKitchenItems(organizationId: string) {
  return openKitchenItems(organizationId)
}

export async function startKitchenItem(
  ctx: ApiContext,
  itemId: string,
  requestId: string,
): Promise<OrderDto> {
  return transitionKitchenItem(ctx, itemId, "start", requestId)
}

export async function readyKitchenItem(
  ctx: ApiContext,
  itemId: string,
  requestId: string,
): Promise<OrderDto> {
  return transitionKitchenItem(ctx, itemId, "ready", requestId)
}

async function transitionKitchenItem(
  ctx: ApiContext,
  itemId: string,
  action: "start" | "ready",
  requestId: string,
): Promise<OrderDto> {
  const item = await findOrderItem(ctx.tenant.id, itemId)
  if (!item) throw new AppError("NOT_FOUND", "Kitchen item not found.")

  if (action === "start") {
    if (!canStartItem(item.status as ItemStatus, item.order.status as OrderStatus)) {
      throw new AppError(
        "STATE_CONFLICT",
        "Only a pending item on an accepted order can be started.",
      )
    }
  } else if (!canReadyItem(item.status as ItemStatus)) {
    throw new AppError("STATE_CONFLICT", "Only a preparing item can be marked ready.")
  }

  await prisma.$transaction(async (tx) => {
    await updateOrderItem(ctx.tenant.id, item.orderId, itemId, {
      status: action === "start" ? "preparing" : "ready",
      startedAt: action === "start" ? new Date() : undefined,
      readyAt: action === "ready" ? new Date() : undefined,
    }, tx)
    if (action === "start" && item.order.status === "accepted") {
      await updateOrder(ctx.tenant.id, item.orderId, {
        status: "preparing",
        version: { increment: 1 },
      }, undefined, tx)
    }
    await recordAudit(tx, {
      ...auditBase(ctx, requestId),
      action: "kitchen.item." + action,
      entityType: "OrderItem",
      entityId: itemId,
      before: { status: item.status },
      after: { status: action === "start" ? "preparing" : "ready" },
    })
    await recordEvent(tx, {
      organizationId: ctx.tenant.id,
      type: "kitchen.item." + action,
      aggregateType: "Order",
      aggregateId: item.orderId,
      payload: { itemId },
    })
    if (action === "start" && item.order.status === "accepted") {
      await notifyOrderStatusInTx(tx, {
        organizationId: ctx.tenant.id,
        orderId: item.orderId,
        reference: item.order.publicReference,
        status: "preparing",
      })
    }
    await syncOrderStatusInTx(ctx.tenant.id, item.orderId, tx)
  })

  const updated = await requireOrder(ctx.tenant.id, item.orderId)
  publishOrderStatusChanged(
    ctx.tenant.id,
    updated,
    updated.status !== item.order.status,
  )
  return updated
}

function branchIdForOrder(
  _organizationId: string,
  order: { branchId: string },
): Promise<string> {
  return Promise.resolve(order.branchId)
}