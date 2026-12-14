import { Router } from "express"

import { defineRoute } from "@/core/http/define-route"

import { storefrontLoyaltyContract } from "./loyalty.contracts"
import { storefrontLoyaltyController } from "./loyalty.controller"

export const loyaltyRouter = Router()

loyaltyRouter.get(
  "/api/v1/storefront/loyalty",
  defineRoute(storefrontLoyaltyContract, storefrontLoyaltyController),
)
