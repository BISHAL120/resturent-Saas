/**
 * Workforce (employee records) contracts. Access control stays in Member.roles.
 */
import { z } from "zod"

const adminAuth = { kind: "roles", roles: ["Admin"] } as const

export const employeeParams = z
  .object({ employeeId: z.string().min(1).max(64) })
  .strict()

const employeeFields = {
  name: z.string().trim().min(1).max(100),
  email: z.string().trim().max(200).optional(),
  phone: z.string().trim().max(30).optional(),
  roleTitle: z.string().trim().min(1).max(60),
  employmentType: z.enum(["full_time", "part_time", "contract"]).optional(),
  hourlyRateMinor: z.number().int().min(0).max(10_000_000).nullable().optional(),
  hiredAt: z.string().trim().min(1).optional(),
}

export const createEmployeeBody = z.object(employeeFields).strict()

export const updateEmployeeBody = z
  .object({
    name: employeeFields.name.optional(),
    email: employeeFields.email,
    phone: employeeFields.phone,
    roleTitle: employeeFields.roleTitle.optional(),
    employmentType: employeeFields.employmentType,
    hourlyRateMinor: employeeFields.hourlyRateMinor,
    hiredAt: employeeFields.hiredAt,
    status: z.enum(["active", "inactive"]).optional(),
  })
  .strict()
  .refine((value) => Object.keys(value).length > 0, {
    message: "Provide at least one field to update.",
  })

const errors = ["UNAUTHENTICATED", "FORBIDDEN", "TENANT_NOT_FOUND"] as const

export const listEmployeesContract = {
  method: "GET" as const,
  path: "/api/v1/admin/employees",
  summary: "List employee records.",
  auth: adminAuth,
  errors,
}

export const createEmployeeContract = {
  method: "POST" as const,
  path: "/api/v1/admin/employees",
  summary: "Create an employee record (HR only; panel access is via members).",
  auth: adminAuth,
  body: createEmployeeBody,
  successStatus: 201,
  errors: [...errors, "VALIDATION_ERROR"] as const,
}

export const updateEmployeeContract = {
  method: "PATCH" as const,
  path: "/api/v1/admin/employees/[employeeId]",
  summary: "Update an employee record.",
  auth: adminAuth,
  params: employeeParams,
  body: updateEmployeeBody,
  errors: [...errors, "VALIDATION_ERROR", "NOT_FOUND"] as const,
}

export const deleteEmployeeContract = {
  method: "DELETE" as const,
  path: "/api/v1/admin/employees/[employeeId]",
  summary: "Delete an employee record.",
  auth: adminAuth,
  params: employeeParams,
  errors: [...errors, "NOT_FOUND"] as const,
}

export const contracts = [
  listEmployeesContract,
  createEmployeeContract,
  updateEmployeeContract,
  deleteEmployeeContract,
] as const