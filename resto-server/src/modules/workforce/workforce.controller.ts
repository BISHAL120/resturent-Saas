import type { z } from "zod"

import type { Controller } from "@/core/http/define-route"

import { addEmployee, editEmployee, getEmployees, removeEmployee } from "./workforce.service"
import { createEmployeeBody, employeeParams, updateEmployeeBody } from "./workforce.contracts"

export const listEmployeesController: Controller = async ({ ctx }) => getEmployees(ctx)

export const createEmployeeController: Controller<
  z.infer<typeof createEmployeeBody>
> = async ({ ctx, body, requestId }) => addEmployee(ctx, body, requestId)

export const updateEmployeeController: Controller<
  z.infer<typeof updateEmployeeBody>,
  unknown,
  z.infer<typeof employeeParams>
> = async ({ ctx, params, body, requestId }) =>
  editEmployee(ctx, params.employeeId, body, requestId)

export const deleteEmployeeController: Controller<
  unknown,
  unknown,
  z.infer<typeof employeeParams>
> = async ({ ctx, params, requestId }) =>
  removeEmployee(ctx, params.employeeId, requestId)
