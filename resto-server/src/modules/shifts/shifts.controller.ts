import type { z } from "zod"

import type { Controller } from "@/core/http/define-route"

import {
  addShift,
  editShift,
  listAdminShiftPage,
  listOwnShifts,
  removeShift,
} from "./shifts.service"
import {
  adminShiftQuery,
  createShiftBody,
  shiftParams,
  staffShiftQuery,
  updateShiftBody,
} from "./shifts.contracts"

export const listAdminShiftsController: Controller<
  unknown,
  z.infer<typeof adminShiftQuery>
> = async ({ ctx, query }) => listAdminShiftPage(ctx, query)

export const createShiftController: Controller<
  z.infer<typeof createShiftBody>
> = async ({ ctx, body, requestId }) => addShift(ctx, body, requestId)

export const updateShiftController: Controller<
  z.infer<typeof updateShiftBody>,
  unknown,
  z.infer<typeof shiftParams>
> = async ({ ctx, params, body, requestId }) =>
  editShift(ctx, params.shiftId, body, requestId)

export const deleteShiftController: Controller<
  unknown,
  unknown,
  z.infer<typeof shiftParams>
> = async ({ ctx, params, requestId }) =>
  removeShift(ctx, params.shiftId, requestId)

export const ownShiftsController: Controller<
  unknown,
  z.infer<typeof staffShiftQuery>
> = async ({ ctx, query }) => listOwnShifts(ctx, query)
