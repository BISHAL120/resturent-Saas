import type { z } from "zod"

import type { Controller } from "@/core/http/define-route"

import {
  attachGuestContact,
  callWaiter,
  getStorefrontBranch,
  getStorefrontMenu,
  guestOrderHistory,
  guestProfile,
  guestProfileContact,
  placeOrder,
  quote,
  trackOrder,
} from "./storefront.service"
import {
  createGuestOrderBody,
  guestOrderHistoryQuery,
  guestProfileContactBody,
  guestProfileQuery,
  guestServiceRequestBody,
  quoteBody,
  referenceParams,
} from "./storefront.contracts"

export const storefrontMenuController: Controller = async ({ ctx }) =>
  getStorefrontMenu(ctx)

export const storefrontBranchController: Controller = async ({ ctx }) =>
  getStorefrontBranch(ctx)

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

export const storefrontOrderHistoryController: Controller<
  unknown,
  z.infer<typeof guestOrderHistoryQuery>
> = async ({ ctx, query }) =>
  guestOrderHistory(ctx, query.visitorId, {
    limit: query.limit,
    cursor: query.cursor,
  })

export const storefrontProfileContactController: Controller<
  unknown,
  z.infer<typeof guestProfileQuery>
> = async ({ ctx, query, request }) =>
  guestProfileContact(
    ctx,
    query.visitorId,
    request.get("x-order-token") ?? undefined,
  )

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

export const storefrontProfileController: Controller<
  unknown,
  z.infer<typeof guestProfileQuery>
> = async ({ ctx, query, request }) =>
  guestProfile(
    ctx,
    query.visitorId,
    request.get("x-order-token") ?? undefined,
  )

export const storefrontAttachContactController: Controller<
  z.infer<typeof guestProfileContactBody>
> = async ({ ctx, body }) => attachGuestContact(ctx, body)
