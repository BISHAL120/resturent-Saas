import { defineRoute } from "@/lib/platform/http"
import { getKitchenTickets } from "@/modules/kitchen"
import { kitchenTicketsContract } from "@/modules/orders"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

export const GET = defineRoute(kitchenTicketsContract, async ({ ctx }) => {
  return getKitchenTickets(ctx)
})
