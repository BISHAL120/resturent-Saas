import type { z } from "zod"

import type { Controller } from "@/core/http/define-route"

import {
  addTable,
  clearTable,
  editBranch,
  editTable,
  getBranches,
  getFloor,
  getOperations,
  getTable,
  removeTable,
  seatTable,
  transferTable,
  updateOperations,
} from "./floor.service"
import {
  branchParams,
  createTableBody,
  seatBody,
  tableParams,
  transferBody,
  updateBranchBody,
  updateOperationsBody,
  updateTableBody,
} from "./floor.contracts"

export const listBranchesController: Controller = async ({ ctx }) => getBranches(ctx)

export const updateBranchController: Controller<
  z.infer<typeof updateBranchBody>,
  unknown,
  z.infer<typeof branchParams>
> = async ({ ctx, params, body, requestId }) =>
  editBranch(ctx, params.branchId, body, requestId)

export const getFloorController: Controller = async ({ ctx }) => getFloor(ctx)

export const createTableController: Controller<
  z.infer<typeof createTableBody>
> = async ({ ctx, body, requestId }) => addTable(ctx, body, requestId)

export const updateTableController: Controller<
  z.infer<typeof updateTableBody>,
  unknown,
  z.infer<typeof tableParams>
> = async ({ ctx, params, body, requestId }) =>
  editTable(ctx, params.tableId, body, requestId)

export const deleteTableController: Controller<
  unknown,
  unknown,
  z.infer<typeof tableParams>
> = async ({ ctx, params, requestId }) =>
  removeTable(ctx, params.tableId, requestId)

export const getTableController: Controller<
  unknown,
  unknown,
  z.infer<typeof tableParams>
> = async ({ ctx, params }) => getTable(ctx, params.tableId)

export const seatTableController: Controller<
  z.infer<typeof seatBody>,
  unknown,
  z.infer<typeof tableParams>
> = async ({ ctx, params, body, requestId }) =>
  seatTable(ctx, params.tableId, body.guestCount, requestId)

export const clearTableController: Controller<
  unknown,
  unknown,
  z.infer<typeof tableParams>
> = async ({ ctx, params, requestId }) =>
  clearTable(ctx, params.tableId, requestId)

export const transferTableController: Controller<
  z.infer<typeof transferBody>,
  unknown,
  z.infer<typeof tableParams>
> = async ({ ctx, params, body, requestId }) =>
  transferTable(ctx, params.tableId, body.toTableId, requestId)

export const getOperationsController: Controller = async ({ ctx }) =>
  getOperations(ctx)

export const updateOperationsController: Controller<
  z.infer<typeof updateOperationsBody>
> = async ({ ctx, body, requestId }) => updateOperations(ctx, body, requestId)
