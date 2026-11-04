import { defineRoute } from "@/lib/platform/http"
import { auditLogPage, managerActivityContract } from "@/modules/reporting"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

export const GET = defineRoute(managerActivityContract, async ({ ctx, query }) => {
  return auditLogPage(ctx, query)
})
