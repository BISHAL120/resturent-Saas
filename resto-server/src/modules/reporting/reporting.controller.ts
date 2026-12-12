import type { z } from "zod"

import type { Controller } from "@/core/http/define-route"

import {
  auditLogPage,
  financeSummary,
  menuReport,
  parseRange,
  salesReport,
} from "./reporting.service"
import { auditQuery, rangeQuery } from "./reporting.contracts"

export const financeSummaryController: Controller<
  unknown,
  z.infer<typeof rangeQuery>
> = async ({ ctx, query }) =>
  financeSummary(ctx, parseRange(query.from, query.to))

export const salesReportController: Controller<
  unknown,
  z.infer<typeof rangeQuery>
> = async ({ ctx, query }) => salesReport(ctx, parseRange(query.from, query.to))

export const menuReportController: Controller<
  unknown,
  z.infer<typeof rangeQuery>
> = async ({ ctx, query }) => menuReport(ctx, parseRange(query.from, query.to))

export const auditLogController: Controller<
  unknown,
  z.infer<typeof auditQuery>
> = async ({ ctx, query }) => auditLogPage(ctx, query)

export const managerActivityController: Controller<
  unknown,
  z.infer<typeof auditQuery>
> = async ({ ctx, query }) => auditLogPage(ctx, query)
