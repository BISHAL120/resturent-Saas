import { Router } from "express"

import { defineRoute } from "@/core/http/define-route"

import {
  listNotificationsContract,
  markAllNotificationsReadContract,
  markNotificationReadContract,
  unreadCountContract,
} from "./notifications.contracts"
import {
  listNotificationsController,
  markAllReadController,
  markReadController,
  unreadCountController,
} from "./notifications.controller"

export const notificationsRouter = Router()

notificationsRouter.get(
  "/api/v1/staff/notifications",
  defineRoute(listNotificationsContract, listNotificationsController),
)
notificationsRouter.get(
  "/api/v1/staff/notifications/unread-count",
  defineRoute(unreadCountContract, unreadCountController),
)
notificationsRouter.post(
  "/api/v1/staff/notifications/read-all",
  defineRoute(markAllNotificationsReadContract, markAllReadController),
)
notificationsRouter.post(
  "/api/v1/staff/notifications/:notificationId/read",
  defineRoute(markNotificationReadContract, markReadController),
)
