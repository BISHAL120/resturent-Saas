import type { z } from "zod"

import type { Controller } from "@/core/http/define-route"

import {
  exportCustomers,
  exportOrders,
  exportSales,
  rangeFromQuery,
  type CsvExport,
} from "./exports.service"
import { exportRangeQuery } from "./exports.contracts"

function sendCsv(
  response: import("express").Response,
  file: CsvExport,
): null {
  response
    .status(200)
    .set({
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": 'attachment; filename="' + file.filename + '"',
      "cache-control": "no-store",
    })
    .send(file.content)
  return null
}

export const exportOrdersController: Controller<
  unknown,
  z.infer<typeof exportRangeQuery>
> = async ({ ctx, query, response }) =>
  sendCsv(
    response,
    await exportOrders(ctx, rangeFromQuery(query.from, query.to)),
  )

export const exportSalesController: Controller<
  unknown,
  z.infer<typeof exportRangeQuery>
> = async ({ ctx, query, response }) =>
  sendCsv(
    response,
    await exportSales(ctx, rangeFromQuery(query.from, query.to)),
  )

export const exportCustomersController: Controller = async ({
  ctx,
  response,
}) => sendCsv(response, await exportCustomers(ctx))
