import { defineRoute } from "@/lib/platform/http"
import { getStorefrontMenu, storefrontMenuContract } from "@/modules/storefront"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

export const GET = defineRoute(storefrontMenuContract, async ({ ctx }) => {
  return getStorefrontMenu(ctx)
})
