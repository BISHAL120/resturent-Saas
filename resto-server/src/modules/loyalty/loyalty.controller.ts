import type { z } from "zod"

import type { Controller } from "@/core/http/define-route"

import { loyaltyQuery } from "./loyalty.contracts"
import { getLoyalty } from "./loyalty.service"

export const storefrontLoyaltyController: Controller<
  unknown,
  z.infer<typeof loyaltyQuery>
> = async ({ ctx, query }) => getLoyalty(ctx.tenant.id, query.visitorId)
