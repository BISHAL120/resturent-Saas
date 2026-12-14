import { Router } from "express"

import { defineRoute } from "@/core/http/define-route"
import {
  auditLogsContract,
  branchComparisonContract,
  financeSummaryContract,
  managerActivityContract,
  menuReportContract,
  salesReportContract,
} from "./reporting.contracts"
import {
  auditLogController,
  branchComparisonController,
  financeSummaryController,
  managerActivityController,
  menuReportController,
  salesReportController,
} from "./reporting.controller"

export const reportingRouter = Router()

reportingRouter.get(
  "/api/v1/admin/finance/summary",
  defineRoute(financeSummaryContract, financeSummaryController),
)
reportingRouter.get(
  "/api/v1/admin/reports/sales",
  defineRoute(salesReportContract, salesReportController),
)
reportingRouter.get(
  "/api/v1/admin/reports/menu-performance",
  defineRoute(menuReportContract, menuReportController),
)
reportingRouter.get(
  "/api/v1/admin/reports/branches/comparison",
  defineRoute(branchComparisonContract, branchComparisonController),
)
reportingRouter.get(
  "/api/v1/admin/audit-logs",
  defineRoute(auditLogsContract, auditLogController),
)
reportingRouter.get(
  "/api/v1/manager/activity",
  defineRoute(managerActivityContract, managerActivityController),
)
