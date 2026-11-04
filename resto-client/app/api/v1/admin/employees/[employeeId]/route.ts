import { defineRoute } from "@/lib/platform/http"
import {
  deleteEmployeeContract,
  editEmployee,
  removeEmployee,
  updateEmployeeContract,
} from "@/modules/workforce"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

export const PATCH = defineRoute(
  updateEmployeeContract,
  async ({ ctx, params, body, requestId }) => {
    return editEmployee(ctx, params.employeeId, body, requestId)
  },
)

export const DELETE = defineRoute(
  deleteEmployeeContract,
  async ({ ctx, params, requestId }) => {
    return removeEmployee(ctx, params.employeeId, requestId)
  },
)
