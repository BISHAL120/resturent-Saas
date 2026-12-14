import type { z } from "zod"

import type { Controller } from "@/core/http/define-route"

import {
  auditLogPage,
  branchComparison,
  financeSummary,
  menuReport,
  parseRange,
  parseRangeDays,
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

export const branchComparisonController: Controller<
  unknown,
  z.infer<typeof rangeQuery>
> = async ({ ctx, query }) =>
  branchComparison(ctx, parseRangeDays(query.from, query.to, 30))

export const auditLogController: Controller<
  unknown,
  z.infer<typeof auditQuery>
> = async ({ ctx, query }) => auditLogPage(ctx, query)

export const managerActivityController: Controller<
  unknown,
  z.infer<typeof auditQuery>
> = async ({ ctx, query }) => auditLogPage(ctx, query)
