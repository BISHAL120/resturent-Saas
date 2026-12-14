/**
 * In-app staff notification contracts. Available to every staff role.
 */
import { z } from "zod"

const staffAuth = {
  kind: "roles",
  roles: ["Admin", "Manager", "Waiter", "Kitchen"],
} as const

export const notificationIdParams = z
  .object({ notificationId: z.string().min(1).max(64) })
  .strict()

export const notificationQuery = z
  .object({
    unread: z.enum(["true", "false"]).optional(),
    limit: z.coerce.number().int().min(1).max(100).optional(),
  })
  .strict()

const errors = ["UNAUTHENTICATED", "FORBIDDEN", "TENANT_NOT_FOUND"] as const

export const listNotificationsContract = {
  method: "GET" as const,
  path: "/api/v1/staff/notifications",
  summary: "List in-app notifications for the workspace, newest first.",
  auth: staffAuth,
  query: notificationQuery,
  errors,
  doc: {
    success: {
      success: true,
      data: [
        {
          id: "ntf_01HX",
          type: "order_status",
          title: "Order ready · ORD-4F2A9C",
          body: "Table T4",
          entityType: "Order",
          entityId: "ord_01HX",
          orderId: "ord_01HX",
          readAt: null,
          createdAt: "2026-01-01T12:00:00.000Z",
        },
      ],
    },
  },
}

export const unreadCountContract = {
  method: "GET" as const,
  path: "/api/v1/staff/notifications/unread-count",
  summary: "Read the unread notification badge count.",
  auth: staffAuth,
  errors,
}

export const markNotificationReadContract = {
  method: "POST" as const,
  path: "/api/v1/staff/notifications/[notificationId]/read",
  summary: "Mark one notification as read.",
  auth: staffAuth,
  params: notificationIdParams,
  errors: [...errors, "NOT_FOUND"] as const,
}

export const markAllNotificationsReadContract = {
  method: "POST" as const,
  path: "/api/v1/staff/notifications/read-all",
  summary: "Mark every notification in the workspace as read.",
  auth: staffAuth,
  errors,
}

export const contracts = [
  listNotificationsContract,
  unreadCountContract,
  markNotificationReadContract,
  markAllNotificationsReadContract,
] as const
