import type { z } from "zod"

import type { Controller } from "@/core/http/define-route"

import { callWaiter, getStorefrontMenu, placeOrder, quote, trackOrder } from "./storefront.service"
import {
  createGuestOrderBody,
  guestServiceRequestBody,
  quoteBody,
  referenceParams,
} from "./storefront.contracts"

export const storefrontMenuController: Controller = async ({ ctx }) =>
  getStorefrontMenu(ctx)

export const storefrontQuoteController: Controller<
  z.infer<typeof quoteBody>
> = async ({ ctx, body }) => quote(ctx, body)

export const storefrontCreateOrderController: Controller<
  z.infer<typeof createGuestOrderBody>
> = async ({ ctx, body, request, requestId }) =>
  placeOrder(ctx, body, request.get("idempotency-key")?.trim(), requestId)

export const storefrontTrackOrderController: Controller<
  unknown,
  unknown,
  z.infer<typeof referenceParams>
> = async ({ ctx, params, request }) =>
  trackOrder(ctx, params.reference, request.get("x-order-token") ?? undefined)

export const storefrontServiceRequestController: Controller<
  z.infer<typeof guestServiceRequestBody>,
  unknown,
  z.infer<typeof referenceParams>
> = async ({ ctx, params, body, request }) =>
  callWaiter(
    ctx,
    params.reference,
    request.get("x-order-token") ?? undefined,
    body,
  )
