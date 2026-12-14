import { Router } from "express"

import { defineRoute } from "@/core/http/define-route"
import {
  storefrontAttachContactContract,
  storefrontBranchContract,
  storefrontCreateOrderContract,
  storefrontGetOrderContract,
  storefrontMenuContract,
  storefrontOrderHistoryContract,
  storefrontProfileContactContract,
  storefrontProfileContract,
  storefrontQuoteContract,
  storefrontServiceRequestContract,
} from "./storefront.contracts"
import {
  storefrontAttachContactController,
  storefrontBranchController,
  storefrontCreateOrderController,
  storefrontMenuController,
  storefrontOrderHistoryController,
  storefrontProfileContactController,
  storefrontProfileController,
  storefrontQuoteController,
  storefrontServiceRequestController,
  storefrontTrackOrderController,
} from "./storefront.controller"

export const storefrontRouter = Router()

storefrontRouter.get(
  "/api/v1/storefront/menu",
  defineRoute(storefrontMenuContract, storefrontMenuController),
)
storefrontRouter.get(
  "/api/v1/storefront/branch",
  defineRoute(storefrontBranchContract, storefrontBranchController),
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
  "/api/v1/storefront/orders",
  defineRoute(storefrontOrderHistoryContract, storefrontOrderHistoryController),
)
storefrontRouter.get(
  "/api/v1/storefront/orders/:reference",
  defineRoute(storefrontGetOrderContract, storefrontTrackOrderController),
)
storefrontRouter.post(
  "/api/v1/storefront/orders/:reference/service-requests",
  defineRoute(storefrontServiceRequestContract, storefrontServiceRequestController),
)
storefrontRouter.get(
  "/api/v1/storefront/profile",
  defineRoute(storefrontProfileContract, storefrontProfileController),
)
storefrontRouter.get(
  "/api/v1/storefront/profile/contact",
  defineRoute(storefrontProfileContactContract, storefrontProfileContactController),
)
storefrontRouter.post(
  "/api/v1/storefront/profile",
  defineRoute(storefrontAttachContactContract, storefrontAttachContactController),
)
