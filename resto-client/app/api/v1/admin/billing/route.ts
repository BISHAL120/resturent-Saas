import { defineRoute } from "@/lib/platform/http"
import { billingContract, getBilling } from "@/modules/identity"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

export const GET = defineRoute(billingContract, async ({ ctx }) => {
  return getBilling(ctx)
})
