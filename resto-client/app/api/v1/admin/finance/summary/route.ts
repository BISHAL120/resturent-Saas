import { defineRoute } from "@/lib/platform/http"
import {
  financeSummary,
  financeSummaryContract,
  parseRange,
} from "@/modules/reporting"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

export const GET = defineRoute(financeSummaryContract, async ({ ctx, query }) => {
  return financeSummary(ctx, parseRange(query.from, query.to))
})
