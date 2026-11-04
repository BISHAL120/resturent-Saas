import { defineRoute } from "@/lib/platform/http"
import { quote, storefrontQuoteContract } from "@/modules/storefront"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

export const POST = defineRoute(storefrontQuoteContract, async ({ ctx, body }) => {
  return quote(ctx, body)
})
