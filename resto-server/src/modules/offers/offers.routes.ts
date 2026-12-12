import { Router } from "express"

import { defineRoute } from "@/core/http/define-route"
import {
  createOfferContract,
  deleteOfferContract,
  listOffersContract,
  storefrontOffersContract,
  updateOfferContract,
} from "./offers.contracts"
import {
  createOfferController,
  deleteOfferController,
  getActiveOffersController,
  listOffersController,
  updateOfferController,
} from "./offers.controller"

export const offersRouter = Router()

offersRouter.get("/api/v1/admin/offers", defineRoute(listOffersContract, listOffersController))
offersRouter.post("/api/v1/admin/offers", defineRoute(createOfferContract, createOfferController))
offersRouter.patch(
  "/api/v1/admin/offers/:offerId",
  defineRoute(updateOfferContract, updateOfferController),
)
offersRouter.delete(
  "/api/v1/admin/offers/:offerId",
  defineRoute(deleteOfferContract, deleteOfferController),
)
offersRouter.get(
  "/api/v1/storefront/offers",
  defineRoute(storefrontOffersContract, getActiveOffersController),
)
