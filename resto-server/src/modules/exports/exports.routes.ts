import { Router } from "express"

import { defineRoute } from "@/core/http/define-route"

import {
  exportCustomersContract,
  exportOrdersContract,
  exportSalesContract,
} from "./exports.contracts"
import {
  exportCustomersController,
  exportOrdersController,
  exportSalesController,
} from "./exports.controller"

export const exportsRouter = Router()

exportsRouter.get(
  "/api/v1/admin/exports/orders",
  defineRoute(exportOrdersContract, exportOrdersController),
)
exportsRouter.get(
  "/api/v1/admin/exports/sales",
  defineRoute(exportSalesContract, exportSalesController),
)
exportsRouter.get(
  "/api/v1/admin/exports/customers",
  defineRoute(exportCustomersContract, exportCustomersController),
)
