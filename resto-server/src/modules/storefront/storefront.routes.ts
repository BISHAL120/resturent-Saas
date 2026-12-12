import { Router } from "express"

import { defineRoute } from "@/core/http/define-route"
import {
  storefrontCreateOrderContract,
  storefrontGetOrderContract,
  storefrontMenuContract,
  storefrontQuoteContract,
  storefrontServiceRequestContract,
} from "./storefront.contracts"
import {
  storefrontCreateOrderController,
  storefrontMenuController,
  storefrontQuoteController,
  storefrontServiceRequestController,
  storefrontTrackOrderController,
} from "./storefront.controller"

export const storefrontRouter = Router()

storefrontRouter.get(
  "/api/v1/storefront/menu",
  defineRoute(storefrontMenuContract, storefrontMenuController),
)
storefrontRouter.post(
  "/api/v1/storefront/quote",
  defineRoute(storefrontQuoteContract, storefrontQuoteController),
)
storefrontRouter.post(
  "/api/v1/storefront/orders",
  defineRoute(storefrontCreateOrderContract, storefrontCreateOrderController),
)
storefrontRouter.get(
  "/api/v1/storefront/orders/:reference",
  defineRoute(storefrontGetOrderContract, storefrontTrackOrderController),
)
storefrontRouter.post(
  "/api/v1/storefront/orders/:reference/service-requests",
  defineRoute(storefrontServiceRequestContract, storefrontServiceRequestController),
)
