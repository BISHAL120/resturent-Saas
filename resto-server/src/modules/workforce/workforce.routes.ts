import { Router } from "express"

import { defineRoute } from "@/core/http/define-route"
import {
  createEmployeeContract,
  deleteEmployeeContract,
  listEmployeesContract,
  updateEmployeeContract,
} from "./workforce.contracts"
import {
  createEmployeeController,
  deleteEmployeeController,
  listEmployeesController,
  updateEmployeeController,
} from "./workforce.controller"

export const workforceRouter = Router()

workforceRouter.get(
  "/api/v1/admin/employees",
  defineRoute(listEmployeesContract, listEmployeesController),
)
workforceRouter.post(
  "/api/v1/admin/employees",
  defineRoute(createEmployeeContract, createEmployeeController),
)
workforceRouter.patch(
  "/api/v1/admin/employees/:employeeId",
  defineRoute(updateEmployeeContract, updateEmployeeController),
)
workforceRouter.delete(
  "/api/v1/admin/employees/:employeeId",
  defineRoute(deleteEmployeeContract, deleteEmployeeController),
)
