import { Router } from "express"

import { defineRoute } from "@/core/http/define-route"

import {
  adminCancelReservationContract,
  adminConfirmReservationContract,
  adminListReservationsContract,
  adminSeatReservationContract,
  guestCancelReservationContract,
  guestCreateReservationContract,
  guestListReservationsContract,
} from "./reservations.contracts"
import {
  adminCancelReservationController,
  adminConfirmReservationController,
  adminListReservationsController,
  adminSeatReservationController,
  guestCancelReservationController,
  guestCreateReservationController,
  guestListReservationsController,
} from "./reservations.controller"

export const reservationsRouter = Router()

reservationsRouter.post(
  "/api/v1/storefront/reservations",
  defineRoute(guestCreateReservationContract, guestCreateReservationController),
)
reservationsRouter.get(
  "/api/v1/storefront/reservations",
  defineRoute(guestListReservationsContract, guestListReservationsController),
)
reservationsRouter.post(
  "/api/v1/storefront/reservations/:reservationId/cancel",
  defineRoute(guestCancelReservationContract, guestCancelReservationController),
)

reservationsRouter.get(
  "/api/v1/admin/reservations",
  defineRoute(adminListReservationsContract, adminListReservationsController),
)
reservationsRouter.post(
  "/api/v1/admin/reservations/:reservationId/confirm",
  defineRoute(adminConfirmReservationContract, adminConfirmReservationController),
)
reservationsRouter.post(
  "/api/v1/admin/reservations/:reservationId/seat",
  defineRoute(adminSeatReservationContract, adminSeatReservationController),
)
reservationsRouter.post(
  "/api/v1/admin/reservations/:reservationId/cancel",
  defineRoute(adminCancelReservationContract, adminCancelReservationController),
)
