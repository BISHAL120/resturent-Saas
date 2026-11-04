import { defineRoute } from "@/lib/platform/http"
import { adminMenuContract, getAdminMenu } from "@/modules/catalog"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

export const GET = defineRoute(adminMenuContract, async ({ ctx }) => {
  return getAdminMenu(ctx)
})
