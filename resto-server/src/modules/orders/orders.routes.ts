import { Router } from "express"

import { defineRoute } from "@/core/http/define-route"
import {
  addOrderItemsContract,
  adminCancelContract,
  adminGetOrderContract,
  adminKdsContract,
  adminListOrdersContract,
  assignDeliveryContract,
  createOrderContract,
  deliverOrderContract,
  dispatchDeliveryContract,
  kitchenReadyContract,
  kitchenStartContract,
  kitchenTicketsContract,
  managerAcceptContract,
  managerCancelContract,
  managerGetOrderContract,
  managerListOrdersContract,
  serveOrderItemContract,
  waiterGetOrderContract,
  waiterListOrdersContract,
} from "./orders.contracts"
import {
  acceptOrderController,
  addOrderItemsController,
  assignDeliveryController,
  cancelOrderController,
  createWaiterOrderController,
  deliverOrderController,
  dispatchDeliveryController,
  getOrderController,
  kitchenTicketsController,
  listOrdersController,
  readyKitchenItemController,
  serveItemController,
  startKitchenItemController,
} from "./orders.controller"

export const ordersRouter = Router()

ordersRouter.get("/api/v1/admin/orders", defineRoute(adminListOrdersContract, listOrdersController))
ordersRouter.get(
  "/api/v1/admin/orders/:orderId",
  defineRoute(adminGetOrderContract, getOrderController),
)
ordersRouter.post(
  "/api/v1/admin/orders/:orderId/cancel",
  defineRoute(adminCancelContract, cancelOrderController),
)
ordersRouter.get("/api/v1/admin/kds/tickets", defineRoute(adminKdsContract, kitchenTicketsController))

ordersRouter.get(
  "/api/v1/manager/orders",
  defineRoute(managerListOrdersContract, listOrdersController),
)
ordersRouter.get(
  "/api/v1/manager/orders/:orderId",
  defineRoute(managerGetOrderContract, getOrderController),
)
ordersRouter.post(
  "/api/v1/manager/orders/:orderId/accept",
  defineRoute(managerAcceptContract, acceptOrderController),
)
ordersRouter.post(
  "/api/v1/manager/orders/:orderId/cancel",
  defineRoute(managerCancelContract, cancelOrderController),
)

ordersRouter.get(
  "/api/v1/waiter/orders",
  defineRoute(waiterListOrdersContract, listOrdersController),
)
ordersRouter.post(
  "/api/v1/waiter/orders",
  defineRoute(createOrderContract, createWaiterOrderController),
)
ordersRouter.get(
  "/api/v1/waiter/orders/:orderId",
  defineRoute(waiterGetOrderContract, getOrderController),
)
ordersRouter.post(
  "/api/v1/waiter/orders/:orderId/items",
  defineRoute(addOrderItemsContract, addOrderItemsController),
)
ordersRouter.post(
  "/api/v1/waiter/orders/:orderId/items/:itemId/serve",
  defineRoute(serveOrderItemContract, serveItemController),
)

ordersRouter.get(
  "/api/v1/kitchen/tickets",
  defineRoute(kitchenTicketsContract, kitchenTicketsController),
)
ordersRouter.post(
  "/api/v1/kitchen/items/:itemId/start",
  defineRoute(kitchenStartContract, startKitchenItemController),
)
ordersRouter.post(
  "/api/v1/kitchen/items/:itemId/ready",
  defineRoute(kitchenReadyContract, readyKitchenItemController),
)

// Delivery fulfilment is shared by Admin, Manager and Waiter.
ordersRouter.post(
  "/api/v1/staff/orders/:orderId/delivery/assign",
  defineRoute(assignDeliveryContract, assignDeliveryController),
)
ordersRouter.post(
  "/api/v1/staff/orders/:orderId/delivery/out-for-delivery",
  defineRoute(dispatchDeliveryContract, dispatchDeliveryController),
)
ordersRouter.post(
  "/api/v1/staff/orders/:orderId/delivery/delivered",
  defineRoute(deliverOrderContract, deliverOrderController),
)
