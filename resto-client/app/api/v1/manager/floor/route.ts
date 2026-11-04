import { defineRoute } from "@/lib/platform/http"
import { getFloor, managerFloorContract } from "@/modules/floor"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

export const GET = defineRoute(managerFloorContract, async ({ ctx }) => {
  return getFloor(ctx)
})
