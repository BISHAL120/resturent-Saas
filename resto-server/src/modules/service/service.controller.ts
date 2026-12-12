import type { z } from "zod"

import type { Controller } from "@/core/http/define-route"

import {
  acknowledgeServiceRequest,
  listServiceRequests,
  resolveServiceRequest,
} from "./service.service"
import { listRequestsQuery, requestIdParams } from "./service.contracts"

export const listServiceRequestsController: Controller<
  unknown,
  z.infer<typeof listRequestsQuery>
> = async ({ ctx, query }) => listServiceRequests(ctx, query)

export const acknowledgeServiceRequestController: Controller<
  unknown,
  unknown,
  z.infer<typeof requestIdParams>
> = async ({ ctx, params, requestId }) =>
  acknowledgeServiceRequest(ctx, params.requestId, requestId)

export const resolveServiceRequestController: Controller<
  unknown,
  unknown,
  z.infer<typeof requestIdParams>
> = async ({ ctx, params, requestId }) =>
  resolveServiceRequest(ctx, params.requestId, requestId)
