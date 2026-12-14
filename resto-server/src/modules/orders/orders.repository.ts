import type { Prisma } from "@prisma/client"

import { prisma } from "@/lib/prisma"

const itemSelect = {
  id: true,
  orderId: true,
  menuItemId: true,
  nameSnapshot: true,
  unitPriceMinor: true,
  quantity: true,
  lineSubtotalMinor: true,
  lineTaxMinor: true,
  lineTotalMinor: true,
  status: true,
  station: true,
  notes: true,
  startedAt: true,
  readyAt: true,
  servedAt: true,
} as const

const orderSelect = {
  id: true,
  publicReference: true,
  status: true,
  paymentStatus: true,
  channel: true,
  branchId: true,
  tableSessionId: true,
  customerId: true,
  note: true,
  subtotalMinor: true,
  taxMinor: true,
  serviceChargeMinor: true,
  tipMinor: true,
  discountMinor: true,
  deliveryFeeMinor: true,
  totalMinor: true,
  currency: true,
  deliveryAddress: true,
  deliveryInstructions: true,
  deliveryStatus: true,
  deliveryAssigneeName: true,
  deliveryAssignedAt: true,
  deliveryOutForDeliveryAt: true,
  deliveryDeliveredAt: true,
  placedAt: true,
  acceptedAt: true,
  readyAt: true,
  servedAt: true,
  completedAt: true,
  cancelledAt: true,
  cancelReason: true,
  createdAt: true,
  items: { orderBy: { createdAt: "asc" }, select: itemSelect },
} as const

export function findSessionForOrdering(
  organizationId: string,
  sessionId: string,
) {
  return prisma.tableSession.findFirst({
    where: { id: sessionId, organizationId, status: "open" },
    select: {
      id: true,
      table: { select: { id: true, label: true, branchId: true } },
    },
  })
}

export function findBranchRates(organizationId: string, branchId: string) {
  return prisma.branch.findFirst({
    where: { id: branchId, organizationId },
    select: {
      taxRateBps: true,
      serviceChargeBps: true,
      acceptingOrders: true,
      currency: true,
      deliveryEnabled: true,
      deliveryFeeMinor: true,
      deliveryFreeAboveMinor: true,
      deliveryMinOrderMinor: true,
      deliveryEtaMinutes: true,
    },
  })
}

export function findMenuItems(organizationId: string, ids: string[]) {
  return prisma.menuItem.findMany({
    where: { organizationId, id: { in: ids } },
    select: {
      id: true,
      name: true,
      priceMinor: true,
      station: true,
      available: true,
      soldOutUntil: true,
    },
  })
}

export function createOrder(
  tx: Prisma.TransactionClient,
  data: {
    organizationId: string
    branchId: string
    publicReference: string
    channel: "dine_in" | "takeaway" | "delivery"
    tableSessionId: string | null
    createdById: string | null
    customerId?: string | null
    guestName?: string
    guestPhone?: string
    guestTokenHash?: string
    note?: string
    subtotalMinor: number
    taxMinor: number
    serviceChargeMinor: number
    discountMinor: number
    tipMinor: number
    deliveryFeeMinor?: number
    totalMinor: number
    deliveryAddress?: Prisma.InputJsonValue
    deliveryInstructions?: string
    deliveryStatus?: "pending"
    items: Prisma.OrderItemCreateWithoutOrderInput[]
  },
) {
  return tx.order.create({
    data: {
      organizationId: data.organizationId,
      branchId: data.branchId,
      publicReference: data.publicReference,
      channel: data.channel,
      status: "submitted",
      paymentStatus: "unpaid",
      tableSessionId: data.tableSessionId,
      createdById: data.createdById,
      customerId: data.customerId,
      guestName: data.guestName,
      guestPhone: data.guestPhone,
      guestTokenHash: data.guestTokenHash,
      note: data.note,
      subtotalMinor: data.subtotalMinor,
      taxMinor: data.taxMinor,
      serviceChargeMinor: data.serviceChargeMinor,
      discountMinor: data.discountMinor,
      tipMinor: data.tipMinor,
      deliveryFeeMinor: data.deliveryFeeMinor ?? 0,
      totalMinor: data.totalMinor,
      deliveryAddress: data.deliveryAddress,
      deliveryInstructions: data.deliveryInstructions,
      deliveryStatus: data.deliveryStatus,
      items: { create: data.items },
    },
    select: orderSelect,
  })
}

export function findOrder(organizationId: string, orderId: string) {
  return prisma.order.findFirst({
    where: { id: orderId, organizationId },
    select: orderSelect,
  })
}

export function findGuestOrder(organizationId: string, reference: string) {
  return prisma.order.findFirst({
    where: { organizationId, publicReference: reference },
    select: {
      ...orderSelect,
      branchId: true,
      guestTokenHash: true,
      tableSession: {
        select: { tableId: true, table: { select: { label: true } } },
      },
    },
  })
}

export function listOrders(
  organizationId: string,
  filters: { status?: string; tableSessionId?: string },
  take: number,
  cursorWhere: Prisma.OrderWhereInput,
) {
  return prisma.order.findMany({
    where: {
      organizationId,
      ...(filters.status
        ? { status: filters.status as Prisma.EnumOrderStatusFilter["equals"] }
        : {}),
      ...(filters.tableSessionId ? { tableSessionId: filters.tableSessionId } : {}),
      ...cursorWhere,
    },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    take,
    select: orderSelect,
  })
}

/** Customer-facing order history. Never selects guest contact fields. */
export function listCustomerOrders(
  organizationId: string,
  customerId: string,
  take: number,
  cursorWhere: Prisma.OrderWhereInput,
) {
  return prisma.order.findMany({
    where: { organizationId, customerId, ...cursorWhere },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    take,
    select: {
      id: true,
      publicReference: true,
      status: true,
      paymentStatus: true,
      channel: true,
      totalMinor: true,
      discountMinor: true,
      currency: true,
      placedAt: true,
      createdAt: true,
      items: {
        orderBy: { createdAt: "asc" },
        select: {
          menuItemId: true,
          nameSnapshot: true,
          quantity: true,
          unitPriceMinor: true,
          lineTotalMinor: true,
          menuItem: {
            select: { available: true, soldOutUntil: true, priceMinor: true },
          },
        },
      },
    },
  })
}

export async function updateOrder(
  organizationId: string,
  orderId: string,
  data: Prisma.OrderUpdateManyMutationInput,
  statusFilter?: string[],
  db: Prisma.TransactionClient | typeof prisma = prisma,
) {
  const result = await db.order.updateMany({
    where: {
      id: orderId,
      organizationId,
      ...(statusFilter ? { status: { in: statusFilter as never } } : {}),
    },
    data,
  })
  return result.count
}

export function findOrderItem(organizationId: string, itemId: string) {
  return prisma.orderItem.findFirst({
    where: { id: itemId, organizationId },
    select: {
      ...itemSelect,
      order: {
        select: { id: true, status: true, publicReference: true },
      },
    },
  })
}

export async function updateOrderItem(
  organizationId: string,
  orderId: string,
  itemId: string,
  data: Prisma.OrderItemUpdateManyMutationInput,
  db: Prisma.TransactionClient | typeof prisma = prisma,
) {
  const result = await db.orderItem.updateMany({
    where: { id: itemId, orderId, organizationId },
    data,
  })
  return result.count
}

export function itemStatuses(organizationId: string, orderId: string) {
  return prisma.orderItem.findMany({
    where: { organizationId, orderId },
    select: { status: true },
  })
}

export function openKitchenItems(organizationId: string) {
  return prisma.orderItem.findMany({
    where: {
      organizationId,
      status: { in: ["pending", "preparing"] },
      order: { status: { in: ["accepted", "preparing", "ready"] } },
    },
    orderBy: { createdAt: "asc" },
    select: {
      ...itemSelect,
      order: {
        select: {
          id: true,
          publicReference: true,
          status: true,
          channel: true,
          placedAt: true,
          tableSession: { select: { table: { select: { label: true } } } },
        },
      },
    },
  })
}

export function findIdempotency(
  organizationId: string,
  key: string,
  route: string,
) {
  return prisma.idempotencyKey.findUnique({
    where: {
      organizationId_key_route: { organizationId, key, route },
    },
    select: { requestHash: true, responseJson: true },
  })
}

export function createIdempotency(
  tx: Prisma.TransactionClient,
  data: {
    organizationId: string
    key: string
    route: string
    requestHash: string
    responseJson: Prisma.InputJsonValue
  },
) {
  return tx.idempotencyKey.create({
    data: {
      organizationId: data.organizationId,
      key: data.key,
      route: data.route,
      requestHash: data.requestHash,
      responseJson: data.responseJson,
      expiresAt: new Date(Date.now() + 24 * 3600_000),
    },
  })
}

export function addItemsToOrder(
  tx: Prisma.TransactionClient,
  organizationId: string,
  orderId: string,
  items: Prisma.OrderItemCreateWithoutOrderInput[],
  totals: {
    subtotalMinor: number
    taxMinor: number
    serviceChargeMinor: number
    deliveryFeeMinor?: number
    totalMinor: number
  },
) {
  return tx.order.update({
    where: { id: orderId },
    data: {
      items: { create: items },
      subtotalMinor: totals.subtotalMinor,
      taxMinor: totals.taxMinor,
      serviceChargeMinor: totals.serviceChargeMinor,
      deliveryFeeMinor: totals.deliveryFeeMinor,
      totalMinor: totals.totalMinor,
      version: { increment: 1 },
      organizationId,
    },
    select: orderSelect,
  })
}