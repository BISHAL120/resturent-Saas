import { Prisma } from "@prisma/client"

import { prisma } from "@/lib/prisma"

type Db = Prisma.TransactionClient | typeof prisma

const notificationSelect = {
  id: true,
  type: true,
  title: true,
  body: true,
  entityType: true,
  entityId: true,
  orderId: true,
  readAt: true,
  createdAt: true,
} as const

export type NotificationRow = Prisma.NotificationGetPayload<{
  select: typeof notificationSelect
}>

export function listNotifications(
  organizationId: string,
  unreadOnly: boolean,
  take: number,
) {
  return prisma.notification.findMany({
    where: {
      organizationId,
      ...(unreadOnly ? { readAt: null } : {}),
    },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    take,
    select: notificationSelect,
  })
}

export function countUnread(organizationId: string) {
  return prisma.notification.count({
    where: { organizationId, readAt: null },
  })
}

export async function markRead(
  organizationId: string,
  notificationId: string,
): Promise<number> {
  const result = await prisma.notification.updateMany({
    where: { id: notificationId, organizationId },
    data: { readAt: new Date() },
  })
  return result.count
}

export async function markAllRead(organizationId: string): Promise<number> {
  const result = await prisma.notification.updateMany({
    where: { organizationId, readAt: null },
    data: { readAt: new Date() },
  })
  return result.count
}

export async function insertNotifications(
  db: Db,
  data: Array<{
    organizationId: string
    type: string
    title: string
    body?: string | null
    entityType: string
    entityId: string
    orderId?: string | null
    dedupeKey: string
  }>,
): Promise<void> {
  if (data.length === 0) return
  await db.notification.createMany({ data, skipDuplicates: true })
}
