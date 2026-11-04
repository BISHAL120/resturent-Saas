import { defineRoute } from "@/lib/platform/http"
import {
  addEmployee,
  createEmployeeContract,
  getEmployees,
  listEmployeesContract,
} from "@/modules/workforce"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

export const GET = defineRoute(listEmployeesContract, async ({ ctx }) => {
  return getEmployees(ctx)
})

export const POST = defineRoute(
  createEmployeeContract,
  async ({ ctx, body, requestId }) => {
    return addEmployee(ctx, body, requestId)
  },
)
