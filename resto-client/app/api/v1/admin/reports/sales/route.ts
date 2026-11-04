import { defineRoute } from "@/lib/platform/http"
import { parseRange, salesReport, salesReportContract } from "@/modules/reporting"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

export const GET = defineRoute(salesReportContract, async ({ ctx, query }) => {
  return salesReport(ctx, parseRange(query.from, query.to))
})
