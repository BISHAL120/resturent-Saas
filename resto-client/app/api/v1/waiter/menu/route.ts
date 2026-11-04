import { defineRoute } from "@/lib/platform/http"
import { getWaiterMenu, waiterMenuContract } from "@/modules/catalog"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

export const GET = defineRoute(waiterMenuContract, async ({ ctx }) => {
  return getWaiterMenu(ctx)
})
