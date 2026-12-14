/**
 * In-app staff notifications.
 *
 * Records are written inside the business transaction (order transitions) so a
 * committed status change always has its notification. No external email/SMS
 * delivery is performed. Dedupe keys keep retries and replay idempotent.
 */
import type { Prisma } from "@prisma/client"

import { prisma } from "@/lib/prisma"
import type { ApiContext } from "@/lib/platform/auth"
import { AppError } from "@/lib/platform/errors"
import { publishRealtimeEvent } from "@/modules/realtime/events"

import {
  countUnread,
  insertNotifications,
  listNotifications,
  markAllRead,
  markRead,
  type NotificationRow,
} from "./notifications.repository"

export type NotificationDto = {
  id: string
  type: string
  title: string
  body: string | null
  entityType: string
  entityId: string
  orderId: string | null
  readAt: Date | null
  createdAt: Date
}

export type OrderStatusForNotification =
  | "submitted"
  | "accepted"
  | "preparing"
  | "ready"
  | "served"
  | "completed"
  | "cancelled"
  | "out_for_delivery"
  | "delivered"

const ORDER_TITLES: Record<OrderStatusForNotification, string> = {
  submitted: "New order",
  accepted: "Order accepted",
  preparing: "Order in preparation",
  ready: "Order ready",
  served: "Order served",
  completed: "Order completed",
  cancelled: "Order cancelled",
  out_for_delivery: "Order out for delivery",
  delivered: "Order delivered",
}

function toDto(row: NotificationRow): NotificationDto {
  return { ...row }
}

export async function notifyOrderStatusInTx(
  tx: Prisma.TransactionClient,
  input: {
    organizationId: string
    orderId: string
    reference: string
    status: OrderStatusForNotification
    tableLabel?: string | null
  },
): Promise<void> {
  const where = input.tableLabel
    ? "Table " + input.tableLabel
    : "Order " + input.reference
  await insertNotifications(tx, [
    {
      organizationId: input.organizationId,
      type: "order_status",
      title: ORDER_TITLES[input.status] + " · " + input.reference,
      body: where,
      entityType: "Order",
      entityId: input.orderId,
      orderId: input.orderId,
      dedupeKey: "order:" + input.orderId + ":" + input.status,
    },
  ])
}

export async function notifyServiceRequest(input: {
  organizationId: string
  requestId: string
  requestType: string
  tableLabel?: string | null
}): Promise<void> {
  await insertNotifications(
    // Service-request creation is not wrapped in a caller transaction.
    prisma,
    [
      {
        organizationId: input.organizationId,
        type: "service_request",
        title: "Guest request · " + input.requestType,
        body: input.tableLabel ? "Table " + input.tableLabel : "New guest call",
        entityType: "ServiceRequest",
        entityId: input.requestId,
        dedupeKey: "service:" + input.requestId + ":created",
      },
    ],
  )
}

export async function listNotificationPage(
  ctx: ApiContext,
  filters: { unreadOnly: boolean; limit: number },
): Promise<NotificationDto[]> {
  const rows = await listNotifications(
    ctx.tenant.id,
    filters.unreadOnly,
    Math.min(Math.max(filters.limit, 1), 100),
  )
  return rows.map(toDto)
}

export async function unreadNotificationCount(
  ctx: ApiContext,
): Promise<{ count: number }> {
  return { count: await countUnread(ctx.tenant.id) }
}

export async function readNotification(
  ctx: ApiContext,
  notificationId: string,
): Promise<{ read: true }> {
  const changed = await markRead(ctx.tenant.id, notificationId)
  if (changed === 0) {
    throw new AppError("NOT_FOUND", "Notification not found.")
  }
  return { read: true }
}

export async function readAllNotifications(
  ctx: ApiContext,
): Promise<{ updated: number }> {
  return { updated: await markAllRead(ctx.tenant.id) }
}

/**
 * Announce a notification that was just committed. The row is looked up by its
 * unique dedupe key so callers can publish after the business transaction
 * without threading generated ids through every service. Best effort: any
 * failure here must never fail the mutation that created the notification.
 */
export async function publishNotificationCreated(
  organizationId: string,
  dedupeKey: string,
  input: { type: string; entityType: string; entityId: string },
): Promise<void> {
  try {
    const row = await prisma.notification.findUnique({
      where: { organizationId_dedupeKey: { organizationId, dedupeKey } },
      select: { id: true },
    })
    if (!row) return
    publishRealtimeEvent({
      type: "notification.created",
      organizationId,
      entity: { kind: "notification", id: row.id },
      payload: {
        notificationId: row.id,
        notificationType: input.type,
        entityType: input.entityType,
        entityId: input.entityId,
      },
    })
  } catch {
    // Best effort: realtime must not affect the notification write.
  }
}
