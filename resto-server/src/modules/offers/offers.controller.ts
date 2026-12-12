import type { z } from "zod"

import type { Controller } from "@/core/http/define-route"

import { addOffer, editOffer, getActiveOffers, getOffers, removeOffer } from "./offers.service"
import { createOfferBody, offerParams, updateOfferBody } from "./offers.contracts"

export const listOffersController: Controller = async ({ ctx }) => getOffers(ctx)

export const createOfferController: Controller<
  z.infer<typeof createOfferBody>
> = async ({ ctx, body, requestId }) => addOffer(ctx, body, requestId)

export const updateOfferController: Controller<
  z.infer<typeof updateOfferBody>,
  unknown,
  z.infer<typeof offerParams>
> = async ({ ctx, params, body, requestId }) =>
  editOffer(ctx, params.offerId, body, requestId)

export const deleteOfferController: Controller<
  unknown,
  unknown,
  z.infer<typeof offerParams>
> = async ({ ctx, params, requestId }) =>
  removeOffer(ctx, params.offerId, requestId)

export const getActiveOffersController: Controller = async ({ ctx }) =>
  getActiveOffers(ctx)
