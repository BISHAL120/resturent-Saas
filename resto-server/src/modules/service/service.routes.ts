import { Router } from "express"

import { defineRoute } from "@/core/http/define-route"
import {
  adminAcknowledgeContract,
  adminListRequestsContract,
  adminResolveContract,
  managerAcknowledgeContract,
  managerListRequestsContract,
  managerResolveContract,
  waiterAcknowledgeContract,
  waiterListRequestsContract,
  waiterResolveContract,
} from "./service.contracts"
import {
  acknowledgeServiceRequestController,
  listServiceRequestsController,
  resolveServiceRequestController,
} from "./service.controller"

export const serviceRouter = Router()

for (const prefix of ["admin", "manager", "waiter"] as const) {
  const listContract =
    prefix === "admin"
      ? adminListRequestsContract
      : prefix === "manager"
        ? managerListRequestsContract
        : waiterListRequestsContract
  const ackContract =
    prefix === "admin"
      ? adminAcknowledgeContract
      : prefix === "manager"
        ? managerAcknowledgeContract
        : waiterAcknowledgeContract
  const resolveContract =
    prefix === "admin"
      ? adminResolveContract
      : prefix === "manager"
        ? managerResolveContract
        : waiterResolveContract

  serviceRouter.get(
    `/api/v1/${prefix}/service-requests`,
    defineRoute(listContract, listServiceRequestsController),
  )
  serviceRouter.post(
    `/api/v1/${prefix}/service-requests/:requestId/acknowledge`,
    defineRoute(ackContract, acknowledgeServiceRequestController),
  )
  serviceRouter.post(
    `/api/v1/${prefix}/service-requests/:requestId/resolve`,
    defineRoute(resolveContract, resolveServiceRequestController),
  )
}
