import { defineRoute } from "@/lib/platform/http"
import { getLowStock, lowStockContract } from "@/modules/inventory"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

export const GET = defineRoute(lowStockContract, async ({ ctx }) => {
  return getLowStock(ctx)
})
