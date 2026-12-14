import { Router } from "express"

import { defineRoute } from "@/core/http/define-route"

import {
  createShiftContract,
  deleteShiftContract,
  listAdminShiftsContract,
  ownShiftsContract,
  updateShiftContract,
} from "./shifts.contracts"
import {
  createShiftController,
  deleteShiftController,
  listAdminShiftsController,
  ownShiftsController,
  updateShiftController,
} from "./shifts.controller"

export const shiftsRouter = Router()

shiftsRouter.get(
  "/api/v1/admin/shifts",
  defineRoute(listAdminShiftsContract, listAdminShiftsController),
)
shiftsRouter.post(
  "/api/v1/admin/shifts",
  defineRoute(createShiftContract, createShiftController),
)
shiftsRouter.patch(
  "/api/v1/admin/shifts/:shiftId",
  defineRoute(updateShiftContract, updateShiftController),
)
shiftsRouter.delete(
  "/api/v1/admin/shifts/:shiftId",
  defineRoute(deleteShiftContract, deleteShiftController),
)
shiftsRouter.get("/api/v1/staff/shifts", defineRoute(ownShiftsContract, ownShiftsController))
