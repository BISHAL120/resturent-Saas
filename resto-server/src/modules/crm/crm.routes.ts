import { Router } from "express"

import { defineRoute } from "@/core/http/define-route"
import {
  getCustomerContract,
  listCustomersContract,
  updateCustomerContract,
} from "./crm.contracts"
import {
  getCustomerController,
  listCustomersController,
  updateCustomerController,
} from "./crm.controller"

export const crmRouter = Router()

crmRouter.get("/api/v1/admin/customers", defineRoute(listCustomersContract, listCustomersController))
crmRouter.get(
  "/api/v1/admin/customers/:customerId",
  defineRoute(getCustomerContract, getCustomerController),
)
crmRouter.patch(
  "/api/v1/admin/customers/:customerId",
  defineRoute(updateCustomerContract, updateCustomerController),
)
