import type { z } from "zod"

import type { Controller } from "@/core/http/define-route"

import {
  cancelGuestReservation,
  cancelReservation,
  confirmReservation,
  createGuestReservation,
  listAdminReservationPage,
  listGuestReservationPage,
  seatReservation,
} from "./reservations.service"
import {
  adminCancelReservationBody,
  adminReservationQuery,
  guestCancelReservationBody,
  guestCreateReservationBody,
  guestReservationQuery,
  reservationIdParams,
} from "./reservations.contracts"

export const guestCreateReservationController: Controller<
  z.infer<typeof guestCreateReservationBody>
> = async ({ ctx, body, requestId }) =>
  createGuestReservation(ctx, body, requestId)

export const guestListReservationsController: Controller<
  unknown,
  z.infer<typeof guestReservationQuery>
> = async ({ ctx, query }) =>
  listGuestReservationPage(ctx, query.visitorId, query.limit ?? 25)

export const guestCancelReservationController: Controller<
  z.infer<typeof guestCancelReservationBody>,
  unknown,
  z.infer<typeof reservationIdParams>
> = async ({ ctx, params, body, requestId }) =>
  cancelGuestReservation(ctx, params.reservationId, body.visitorId, requestId)

export const adminListReservationsController: Controller<
  unknown,
  z.infer<typeof adminReservationQuery>
> = async ({ ctx, query }) => listAdminReservationPage(ctx, query)

export const adminConfirmReservationController: Controller<
  unknown,
  unknown,
  z.infer<typeof reservationIdParams>
> = async ({ ctx, params, requestId }) =>
  confirmReservation(ctx, params.reservationId, requestId)

export const adminSeatReservationController: Controller<
  unknown,
  unknown,
  z.infer<typeof reservationIdParams>
> = async ({ ctx, params, requestId }) =>
  seatReservation(ctx, params.reservationId, requestId)

export const adminCancelReservationController: Controller<
  z.infer<typeof adminCancelReservationBody>,
  unknown,
  z.infer<typeof reservationIdParams>
> = async ({ ctx, params, body, requestId }) =>
  cancelReservation(ctx, params.reservationId, body.reason, requestId)
