import type { z } from "zod"

import type { Controller } from "@/core/http/define-route"

import {
  listNotificationPage,
  readAllNotifications,
  readNotification,
  unreadNotificationCount,
} from "./notifications.service"
import {
  notificationIdParams,
  notificationQuery,
} from "./notifications.contracts"

export const listNotificationsController: Controller<
  unknown,
  z.infer<typeof notificationQuery>
> = async ({ ctx, query }) =>
  listNotificationPage(ctx, {
    unreadOnly: query.unread === "true",
    limit: query.limit ?? 30,
  })

export const unreadCountController: Controller = async ({ ctx }) =>
  unreadNotificationCount(ctx)

export const markReadController: Controller<
  unknown,
  unknown,
  z.infer<typeof notificationIdParams>
> = async ({ ctx, params }) => readNotification(ctx, params.notificationId)

export const markAllReadController: Controller = async ({ ctx }) =>
  readAllNotifications(ctx)
