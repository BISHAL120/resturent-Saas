import type { z } from "zod"

import type { Controller } from "@/core/http/define-route"

import { editCustomer, getCustomer, listCustomerPage } from "./crm.service"
import { customerParams, listCustomersQuery, updateCustomerBody } from "./crm.contracts"

export const listCustomersController: Controller<
  unknown,
  z.infer<typeof listCustomersQuery>
> = async ({ ctx, query }) => listCustomerPage(ctx, query)

export const getCustomerController: Controller<
  unknown,
  unknown,
  z.infer<typeof customerParams>
> = async ({ ctx, params }) => getCustomer(ctx, params.customerId)

export const updateCustomerController: Controller<
  z.infer<typeof updateCustomerBody>,
  unknown,
  z.infer<typeof customerParams>
> = async ({ ctx, params, body, requestId }) =>
  editCustomer(ctx, params.customerId, body, requestId)
