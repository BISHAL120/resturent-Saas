import { defineRoute } from "@/lib/platform/http"
import { menuReport, menuReportContract, parseRange } from "@/modules/reporting"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

export const GET = defineRoute(menuReportContract, async ({ ctx, query }) => {
  return menuReport(ctx, parseRange(query.from, query.to))
})
