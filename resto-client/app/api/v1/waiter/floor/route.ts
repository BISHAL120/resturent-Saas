import { defineRoute } from "@/lib/platform/http"
import { getFloor, waiterFloorContract } from "@/modules/floor"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

export const GET = defineRoute(waiterFloorContract, async ({ ctx }) => {
  return getFloor(ctx)
})
