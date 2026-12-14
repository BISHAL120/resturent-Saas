/**
 * Order and kitchen contracts. Pure module (zod only).
 */
import { z } from "zod"

const waiterAuth = { kind: "roles", roles: ["Waiter"] } as const
const managerAuth = { kind: "roles", roles: ["Manager"] } as const
const adminAuth = { kind: "roles", roles: ["Admin"] } as const
const kitchenAuth = { kind: "roles", roles: ["Kitchen"] } as const
const deliveryStaffAuth = {
  kind: "roles",
  roles: ["Admin", "Manager", "Waiter"],
} as const

export const orderIdParams = z
  .object({ orderId: z.string().min(1).max(64) })
  .strict()

const orderItemInput = z
  .object({
    menuItemId: z.string().min(1, "Pick a menu item."),
    quantity: z.number().int().min(1).max(20),
    notes: z.string().trim().max(200).optional(),
  })
  .strict()

const itemsField = z.array(orderItemInput).min(1).max(100)

export const createOrderBody = z
  .object({
    tableSessionId: z.string().min(1, "Seat the table first."),
    items: itemsField,
    note: z.string().trim().max(500).optional(),
  })
  .strict()

export const addOrderItemsBody = z
  .object({
    items: itemsField,
    note: z.string().trim().max(500).optional(),
  })
  .strict()

export const cancelOrderBody = z
  .object({ reason: z.string().trim().min(3).max(500) })
  .strict()

export const assignDeliveryBody = z
  .object({ assigneeName: z.string().trim().min(1).max(100) })
  .strict()

export const orderItemParams = z
  .object({
    orderId: z.string().min(1).max(64),
    itemId: z.string().min(1).max(64),
  })
  .strict()

export const kitchenItemParams = z
  .object({ itemId: z.string().min(1).max(64) })
  .strict()

export const listOrdersQuery = z
  .object({
    status: z
      .enum([
        "draft",
        "submitted",
        "accepted",
        "preparing",
        "ready",
        "served",
        "completed",
        "cancelled",
      ])
      .optional(),
    tableSessionId: z.string().min(1).max(64).optional(),
    limit: z.coerce.number().int().min(1).max(100).optional(),
    cursor: z.string().min(1).optional(),
  })
  .strict()

const orderErrors = [
  "UNAUTHENTICATED",
  "FORBIDDEN",
  "SUBSCRIPTION_INACTIVE",
  "TENANT_NOT_FOUND",
] as const

export const createOrderContract = {
  method: "POST" as const,
  path: "/api/v1/waiter/orders",
  summary: "Submit a dine-in order for an open table session.",
  auth: waiterAuth,
  body: createOrderBody,
  successStatus: 201,
  errors: [...orderErrors, "VALIDATION_ERROR", "NOT_FOUND", "STATE_CONFLICT"] as const,
  doc: {
    headers: {
      "Idempotency-Key": "required; reuse to replay the same submission",
    },
    body: {
      tableSessionId: "ts_01HX",
      items: [
        { menuItemId: "mi_01HX", quantity: 2, notes: "no onion" },
        { menuItemId: "mi_02HX", quantity: 1 },
      ],
      note: "Birthday table",
    },
    success: {
      success: true,
      data: {
        id: "ord_01HX",
        publicReference: "ORD-4F2A9C",
        status: "submitted",
        channel: "dine_in",
        tableSessionId: "ts_01HX",
        subtotalMinor: 2400,
        taxMinor: 198,
        serviceChargeMinor: 0,
        discountMinor: 0,
        tipMinor: 0,
        totalMinor: 2598,
        currency: "USD",
        items: [
          {
            id: "oi_01HX",
            nameSnapshot: "Truffle Fries",
            quantity: 2,
            status: "pending",
            station: "Fryer",
          },
        ],
      },
    },
  },
}

export const addOrderItemsContract = {
  method: "POST" as const,
  path: "/api/v1/waiter/orders/[orderId]/items",
  summary: "Add items to an order that is still in service.",
  auth: waiterAuth,
  params: orderIdParams,
  body: addOrderItemsBody,
  errors: [...orderErrors, "VALIDATION_ERROR", "NOT_FOUND", "STATE_CONFLICT"] as const,
}

export const serveOrderItemContract = {
  method: "POST" as const,
  path: "/api/v1/waiter/orders/[orderId]/items/[itemId]/serve",
  summary: "Mark a ready item as served to the table.",
  auth: waiterAuth,
  params: orderItemParams,
  errors: [...orderErrors, "NOT_FOUND", "STATE_CONFLICT"] as const,
}

export const waiterListOrdersContract = {
  method: "GET" as const,
  path: "/api/v1/waiter/orders",
  summary: "List orders, optionally for one table session.",
  auth: waiterAuth,
  query: listOrdersQuery,
  errors: orderErrors,
}

export const waiterGetOrderContract = {
  method: "GET" as const,
  path: "/api/v1/waiter/orders/[orderId]",
  summary: "Read one order with its items and totals.",
  auth: waiterAuth,
  params: orderIdParams,
  errors: [...orderErrors, "NOT_FOUND"] as const,
}

export const managerListOrdersContract = {
  method: "GET" as const,
  path: "/api/v1/manager/orders",
  summary: "List orders with optional status/session filters.",
  auth: managerAuth,
  query: listOrdersQuery,
  errors: orderErrors,
}

export const managerGetOrderContract = {
  method: "GET" as const,
  path: "/api/v1/manager/orders/[orderId]",
  summary: "Read any order in the workspace.",
  auth: managerAuth,
  params: orderIdParams,
  errors: [...orderErrors, "NOT_FOUND"] as const,
}

export const managerAcceptContract = {
  method: "POST" as const,
  path: "/api/v1/manager/orders/[orderId]/accept",
  summary: "Accept a submitted order so the kitchen can start it.",
  auth: managerAuth,
  params: orderIdParams,
  errors: [...orderErrors, "NOT_FOUND", "STATE_CONFLICT"] as const,
}

export const managerCancelContract = {
  method: "POST" as const,
  path: "/api/v1/manager/orders/[orderId]/cancel",
  summary: "Cancel an order that is not yet served.",
  auth: managerAuth,
  params: orderIdParams,
  body: cancelOrderBody,
  errors: [...orderErrors, "VALIDATION_ERROR", "NOT_FOUND", "STATE_CONFLICT"] as const,
}

export const adminListOrdersContract = {
  method: "GET" as const,
  path: "/api/v1/admin/orders",
  summary: "List every order in the workspace.",
  auth: adminAuth,
  query: listOrdersQuery,
  errors: ["UNAUTHENTICATED", "FORBIDDEN", "TENANT_NOT_FOUND"] as const,
}

export const adminGetOrderContract = {
  method: "GET" as const,
  path: "/api/v1/admin/orders/[orderId]",
  summary: "Read any order in the workspace.",
  auth: adminAuth,
  params: orderIdParams,
  errors: ["UNAUTHENTICATED", "FORBIDDEN", "NOT_FOUND", "TENANT_NOT_FOUND"] as const,
}

export const adminCancelContract = {
  method: "POST" as const,
  path: "/api/v1/admin/orders/[orderId]/cancel",
  summary: "Cancel an order on behalf of the restaurant.",
  auth: adminAuth,
  params: orderIdParams,
  body: cancelOrderBody,
  errors: ["UNAUTHENTICATED", "FORBIDDEN", "VALIDATION_ERROR", "NOT_FOUND", "STATE_CONFLICT", "TENANT_NOT_FOUND"] as const,
}

export const adminKdsContract = {
  method: "GET" as const,
  path: "/api/v1/admin/kds/tickets",
  summary: "Read the kitchen queue as a monitor (no transitions).",
  auth: adminAuth,
  errors: [
    "UNAUTHENTICATED",
    "FORBIDDEN",
    "TENANT_NOT_FOUND",
  ] as const,
}

export const kitchenTicketsContract = {
  method: "GET" as const,
  path: "/api/v1/kitchen/tickets",
  summary: "Read open kitchen items grouped by station.",
  auth: kitchenAuth,
  errors: orderErrors,
}

export const kitchenStartContract = {
  method: "POST" as const,
  path: "/api/v1/kitchen/items/[itemId]/start",
  summary: "Start preparing a pending item on an accepted order.",
  auth: kitchenAuth,
  params: kitchenItemParams,
  errors: [...orderErrors, "NOT_FOUND", "STATE_CONFLICT"] as const,
}

export const kitchenReadyContract = {
  method: "POST" as const,
  path: "/api/v1/kitchen/items/[itemId]/ready",
  summary: "Mark a preparing item ready for service.",
  auth: kitchenAuth,
  params: kitchenItemParams,
  errors: [...orderErrors, "NOT_FOUND", "STATE_CONFLICT"] as const,
}

export const assignDeliveryContract = {
  method: "POST" as const,
  path: "/api/v1/staff/orders/[orderId]/delivery/assign",
  summary: "Assign a courier to a delivery order.",
  auth: deliveryStaffAuth,
  params: orderIdParams,
  body: assignDeliveryBody,
  errors: [...orderErrors, "VALIDATION_ERROR", "NOT_FOUND", "STATE_CONFLICT"] as const,
  doc: {
    body: { assigneeName: "Rafiq" },
  },
}

export const dispatchDeliveryContract = {
  method: "POST" as const,
  path: "/api/v1/staff/orders/[orderId]/delivery/out-for-delivery",
  summary: "Mark a ready, assigned delivery order as out for delivery.",
  auth: deliveryStaffAuth,
  params: orderIdParams,
  errors: [...orderErrors, "NOT_FOUND", "STATE_CONFLICT"] as const,
}

export const deliverOrderContract = {
  method: "POST" as const,
  path: "/api/v1/staff/orders/[orderId]/delivery/delivered",
  summary: "Mark an out-for-delivery order delivered and complete it.",
  auth: deliveryStaffAuth,
  params: orderIdParams,
  errors: [...orderErrors, "NOT_FOUND", "STATE_CONFLICT"] as const,
}

export const contracts = [
  createOrderContract,
  waiterListOrdersContract,
  addOrderItemsContract,
  serveOrderItemContract,
  waiterGetOrderContract,
  managerListOrdersContract,
  managerGetOrderContract,
  managerAcceptContract,
  managerCancelContract,
  adminListOrdersContract,
  adminGetOrderContract,
  adminCancelContract,
  adminKdsContract,
  kitchenTicketsContract,
  kitchenStartContract,
  kitchenReadyContract,
  assignDeliveryContract,
  dispatchDeliveryContract,
  deliverOrderContract,
] as const