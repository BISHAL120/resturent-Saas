import { Router } from "express"

import { defineRoute } from "@/core/http/define-route"
import {
  createTableContract,
  deleteTableContract,
  listBranchesContract,
  listTablesContract,
  managerClearTableContract,
  managerFloorContract,
  managerOperationsContract,
  managerTransferTableContract,
  managerUpdateOperationsContract,
  updateBranchContract,
  updateTableContract,
  waiterClearContract,
  waiterFloorContract,
  waiterSeatContract,
  waiterTableContract,
} from "./floor.contracts"
import {
  clearTableController,
  createTableController,
  deleteTableController,
  getFloorController,
  getOperationsController,
  getTableController,
  listBranchesController,
  seatTableController,
  transferTableController,
  updateBranchController,
  updateOperationsController,
  updateTableController,
} from "./floor.controller"

export const floorRouter = Router()

floorRouter.get("/api/v1/admin/branches", defineRoute(listBranchesContract, listBranchesController))
floorRouter.patch(
  "/api/v1/admin/branches/:branchId",
  defineRoute(updateBranchContract, updateBranchController),
)
floorRouter.get("/api/v1/admin/tables", defineRoute(listTablesContract, getFloorController))
floorRouter.post("/api/v1/admin/tables", defineRoute(createTableContract, createTableController))
floorRouter.patch(
  "/api/v1/admin/tables/:tableId",
  defineRoute(updateTableContract, updateTableController),
)
floorRouter.delete(
  "/api/v1/admin/tables/:tableId",
  defineRoute(deleteTableContract, deleteTableController),
)
floorRouter.get("/api/v1/manager/floor", defineRoute(managerFloorContract, getFloorController))
floorRouter.post(
  "/api/v1/manager/floor/tables/:tableId/clear",
  defineRoute(managerClearTableContract, clearTableController),
)
floorRouter.post(
  "/api/v1/manager/floor/tables/:tableId/transfer",
  defineRoute(managerTransferTableContract, transferTableController),
)
floorRouter.get("/api/v1/manager/operations", defineRoute(managerOperationsContract, getOperationsController))
floorRouter.patch(
  "/api/v1/manager/operations",
  defineRoute(managerUpdateOperationsContract, updateOperationsController),
)
floorRouter.get("/api/v1/waiter/floor", defineRoute(waiterFloorContract, getFloorController))
floorRouter.get(
  "/api/v1/waiter/tables/:tableId",
  defineRoute(waiterTableContract, getTableController),
)
floorRouter.post(
  "/api/v1/waiter/tables/:tableId/seat",
  defineRoute(waiterSeatContract, seatTableController),
)
floorRouter.post(
  "/api/v1/waiter/tables/:tableId/clear",
  defineRoute(waiterClearContract, clearTableController),
)
