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
import { defaultBranchFor, ensureGuestSession } from "@/modules/floor"
import { deductForOrder, restoreForOrder } from "@/modules/inventory"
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
  tableSessionId: string | null
  customerId: string | null
  note: string | null
  subtotalMinor: number
  taxMinor: number
  serviceChargeMinor: number
  tipMinor: number
  discountMinor: number
  totalMinor: number
  currency: string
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

function referenceFor(): string {
  return "ORD-" + randomBytes(3).toString("hex").toUpperCase()
}

async function priceItems(
  organizationId: string,
  branchId: string,
  items: readonly ItemInput[],
) {
  const branch = await findBranchRates(organizationId, branchId)
  if (!branch) throw new AppError("NOT_FOUND", "Branch not found.")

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

  return { branch, totals: priceOrder(lines, branch) }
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
  const { branch, totals } = await priceItems(ctx.tenant.id, branchId, input.items)

  const subtotalMinor = order.subtotalMinor + totals.subtotalMinor
  const taxMinor = order.taxMinor + totals.taxMinor
  const serviceChargeMinor = applyBps(subtotalMinor, branch.serviceChargeBps)
  const totalMinor =
    subtotalMinor +
    taxMinor +
    serviceChargeMinor +
    order.tipMinor -
    order.discountMinor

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
      { subtotalMinor, taxMinor, serviceChargeMinor, totalMinor },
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

  return requireOrder(ctx.tenant.id, orderId)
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
    await deductForOrder(tx, ctx.tenant.id, orderId, ctx.user?.id ?? null)
  })

  return requireOrder(ctx.tenant.id, orderId)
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
    await restoreForOrder(tx, ctx.tenant.id, orderId, ctx.user?.id ?? null)
  })

  return requireOrder(ctx.tenant.id, orderId)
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
      status: true,
      paymentStatus: true,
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
}

export type GuestOrderRow = NonNullable<Awaited<ReturnType<typeof findGuestOrder>>>

export function getGuestOrder(
  organizationId: string,
  reference: string,
): Promise<GuestOrderRow | null> {
  return findGuestOrder(organizationId, reference)
}

export type StorefrontQuote = {
  branchId: string
  currency: string
  subtotalMinor: number
  taxMinor: number
  serviceChargeMinor: number
  totalMinor: number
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
): Promise<{ branchId: string; currency: string }> {
  if (tableId) {
    const table = await prisma.table.findFirst({
      where: { id: tableId, organizationId },
      select: { branchId: true },
    })
    if (!table) throw new AppError("NOT_FOUND", "Table not found.")
    return { branchId: table.branchId, currency: "USD" }
  }
  const fallback = await defaultBranchFor(organizationId)
  return { branchId: fallback.id, currency: fallback.currency }
}

export async function quoteStorefrontOrder(
  ctx: ApiContext,
  input: { tableId?: string; items: ItemInput[] },
): Promise<StorefrontQuote> {
  const branchRef = await storefrontBranch(ctx.tenant.id, input.tableId)
  const { branch, totals } = await priceItems(
    ctx.tenant.id,
    branchRef.branchId,
    input.items,
  )
  return {
    branchId: branchRef.branchId,
    currency: branch.currency,
    subtotalMinor: totals.subtotalMinor,
    taxMinor: totals.taxMinor,
    serviceChargeMinor: totals.serviceChargeMinor,
    totalMinor: totals.totalMinor,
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
    tableId?: string
    items: ItemInput[]
    guestName?: string
    guestPhone?: string
    note?: string
    discountMinor?: number
  },
  guestTokenHash: string,
  requestId: string,
  tx?: Prisma.TransactionClient,
): Promise<OrderDto> {
  const run = async (db: Prisma.TransactionClient): Promise<OrderDto> => {
  let branchId: string
  let sessionId: string | null = null
  let channel: "dine_in" | "takeaway" = "takeaway"

  if (input.tableId) {
    const guest = await ensureGuestSession(ctx.tenant.id, input.tableId)
    branchId = guest.branchId
    sessionId = guest.sessionId
    channel = "dine_in"
  } else {
    branchId = (await defaultBranchFor(ctx.tenant.id)).id
  }

  const { branch, totals } = await priceItems(ctx.tenant.id, branchId, input.items)
  if (!branch.acceptingOrders) {
    throw new AppError("STATE_CONFLICT", "The restaurant is not accepting orders.")
  }
  const discountMinor = Math.max(0, input.discountMinor ?? 0)

  const created = await createOrder(db, {
      organizationId: ctx.tenant.id,
      branchId,
      channel,
      publicReference: referenceFor(),
      tableSessionId: sessionId,
      createdById: null,
      guestName: input.guestName,
      guestPhone: input.guestPhone,
      guestTokenHash,
      note: input.note,
      subtotalMinor: totals.subtotalMinor,
      taxMinor: totals.taxMinor,
      serviceChargeMinor: totals.serviceChargeMinor,
      discountMinor,
      tipMinor: 0,
      totalMinor: Math.max(0, totals.totalMinor - discountMinor),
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
    },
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
    select: { status: true, servedAt: true },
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
    await syncOrderStatusInTx(ctx.tenant.id, item.orderId, tx)
  })

  return requireOrder(ctx.tenant.id, item.orderId)
}

async function branchIdForOrder(
  organizationId: string,
  order: OrderDto,
): Promise<string> {
  const session = order.tableSessionId
    ? await prisma.tableSession.findFirst({
        where: { id: order.tableSessionId, organizationId },
        select: { table: { select: { branchId: true } } },
      })
    : null
  if (!session) throw new AppError("NOT_FOUND", "Table session not found.")
  return session.table.branchId
}