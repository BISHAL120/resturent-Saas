import type { z } from "zod"

import type { Controller } from "@/core/http/define-route"

import {
  acceptOrder,
  addOrderItems,
  assignDelivery,
  cancelOrder,
  createWaiterOrder,
  deliverOrder,
  dispatchDelivery,
  getOrder,
  listOrderPage,
  readyKitchenItem,
  serveItem,
  startKitchenItem,
} from "./orders.service"
import { getKitchenTickets } from "@/modules/kitchen/kitchen.service"
import {
  addOrderItemsBody,
  assignDeliveryBody,
  cancelOrderBody,
  createOrderBody,
  kitchenItemParams,
  listOrdersQuery,
  orderIdParams,
  orderItemParams,
} from "./orders.contracts"

export const listOrdersController: Controller<
  unknown,
  z.infer<typeof listOrdersQuery>
> = async ({ ctx, query }) => listOrderPage(ctx, query)

export const getOrderController: Controller<
  unknown,
  unknown,
  z.infer<typeof orderIdParams>
> = async ({ ctx, params }) => getOrder(ctx, params.orderId)

export const createWaiterOrderController: Controller<
  z.infer<typeof createOrderBody>
> = async ({ ctx, body, request, requestId }) =>
  createWaiterOrder(
    ctx,
    body,
    request.get("idempotency-key")?.trim(),
    requestId,
  )

export const addOrderItemsController: Controller<
  z.infer<typeof addOrderItemsBody>,
  unknown,
  z.infer<typeof orderIdParams>
> = async ({ ctx, params, body, requestId }) =>
  addOrderItems(ctx, params.orderId, body, requestId)

export const acceptOrderController: Controller<
  unknown,
  unknown,
  z.infer<typeof orderIdParams>
> = async ({ ctx, params, requestId }) =>
  acceptOrder(ctx, params.orderId, requestId)

export const cancelOrderController: Controller<
  z.infer<typeof cancelOrderBody>,
  unknown,
  z.infer<typeof orderIdParams>
> = async ({ ctx, params, body, requestId }) =>
  cancelOrder(ctx, params.orderId, body.reason, requestId)

export const serveItemController: Controller<
  unknown,
  unknown,
  z.infer<typeof orderItemParams>
> = async ({ ctx, params, requestId }) =>
  serveItem(ctx, params.orderId, params.itemId, requestId)

export const startKitchenItemController: Controller<
  unknown,
  unknown,
  z.infer<typeof kitchenItemParams>
> = async ({ ctx, params, requestId }) =>
  startKitchenItem(ctx, params.itemId, requestId)

export const readyKitchenItemController: Controller<
  unknown,
  unknown,
  z.infer<typeof kitchenItemParams>
> = async ({ ctx, params, requestId }) =>
  readyKitchenItem(ctx, params.itemId, requestId)

export const kitchenTicketsController: Controller = async ({ ctx }) =>
  getKitchenTickets(ctx)

export const assignDeliveryController: Controller<
  z.infer<typeof assignDeliveryBody>,
  unknown,
  z.infer<typeof orderIdParams>
> = async ({ ctx, params, body, requestId }) =>
  assignDelivery(ctx, params.orderId, body.assigneeName, requestId)

export const dispatchDeliveryController: Controller<
  unknown,
  unknown,
  z.infer<typeof orderIdParams>
> = async ({ ctx, params, requestId }) =>
  dispatchDelivery(ctx, params.orderId, requestId)

export const deliverOrderController: Controller<
  unknown,
  unknown,
  z.infer<typeof orderIdParams>
> = async ({ ctx, params, requestId }) =>
  deliverOrder(ctx, params.orderId, requestId)
