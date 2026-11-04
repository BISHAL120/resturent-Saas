import { defineRoute } from "@/lib/platform/http"
import { auditLogPage, auditLogsContract } from "@/modules/reporting"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

export const GET = defineRoute(auditLogsContract, async ({ ctx, query }) => {
  return auditLogPage(ctx, query)
})
