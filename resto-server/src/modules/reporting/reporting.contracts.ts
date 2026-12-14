/**
 * Reporting and audit contracts. Read-only, Admin only.
 */
import { z } from "zod"

const adminAuth = { kind: "roles", roles: ["Admin"] } as const
const managerAuth = { kind: "roles", roles: ["Manager"] } as const

export const rangeQuery = z
  .object({
    from: z.string().trim().min(1).optional(),
    to: z.string().trim().min(1).optional(),
  })
  .strict()

export const auditQuery = z
  .object({
    action: z.string().trim().max(100).optional(),
    entityType: z.string().trim().max(60).optional(),
    actorId: z.string().trim().max(64).optional(),
    from: z.string().trim().min(1).optional(),
    to: z.string().trim().min(1).optional(),
    limit: z.coerce.number().int().min(1).max(100).optional(),
    cursor: z.string().min(1).optional(),
  })
  .strict()

const errors = ["UNAUTHENTICATED", "FORBIDDEN", "TENANT_NOT_FOUND"] as const

export const financeSummaryContract = {
  method: "GET" as const,
  path: "/api/v1/admin/finance/summary",
  summary: "Sales, tax, tips, discounts and payment method mix for a range.",
  auth: adminAuth,
  query: rangeQuery,
  errors: [...errors, "VALIDATION_ERROR"] as const,
  doc: {
    success: {
      success: true,
      data: {
        from: "2026-01-01T00:00:00.000Z",
        to: "2026-01-02T00:00:00.000Z",
        orders: {
          count: 12,
          grossMinor: 24500,
          taxMinor: 2021,
          tipMinor: 1800,
          discountMinor: 0,
        },
        payments: {
          capturedMinor: 24500,
          refundedMinor: 500,
          netMinor: 24000,
          methods: [{ method: "card", count: 9, totalMinor: 20000 }],
        },
      },
    },
  },
}

export const salesReportContract = {
  method: "GET" as const,
  path: "/api/v1/admin/reports/sales",
  summary: "Daily order counts and gross sales for a range.",
  auth: adminAuth,
  query: rangeQuery,
  errors: [...errors, "VALIDATION_ERROR"] as const,
}

export const menuReportContract = {
  method: "GET" as const,
  path: "/api/v1/admin/reports/menu-performance",
  summary: "Best-selling menu items by quantity and revenue.",
  auth: adminAuth,
  query: rangeQuery,
  errors: [...errors, "VALIDATION_ERROR"] as const,
}

export const branchComparisonContract = {
  method: "GET" as const,
  path: "/api/v1/admin/reports/branches/comparison",
  summary:
    "Per-branch sales, channel and payment comparison with period deltas.",
  auth: adminAuth,
  query: rangeQuery,
  errors: [...errors, "VALIDATION_ERROR"] as const,
  doc: {
    success: {
      success: true,
      data: {
        from: "2026-01-01T00:00:00.000Z",
        to: "2026-01-31T00:00:00.000Z",
        previousFrom: "2025-12-02T00:00:00.000Z",
        previousTo: "2026-01-01T00:00:00.000Z",
        mixedCurrency: false,
        currencies: ["USD"],
        branches: [
          {
            branchId: "br_main",
            name: "Main Dining",
            currency: "USD",
            orders: 42,
            cancelled: 1,
            grossMinor: 128000,
            discountMinor: 4200,
            netMinor: 123800,
            avgTicketMinor: 2948,
            channels: { dine_in: 30, takeaway: 8, delivery: 4 },
            delta: {
              ordersPct: 12.5,
              grossPct: 9.1,
              netPct: 8.8,
              avgTicketPct: -3.1,
              cancelledPct: null,
            },
            topItems: [
              {
                menuItemId: "item_burger",
                name: "Grilled Chicken Burger",
                quantity: 18,
                revenueMinor: 27900,
              },
            ],
            payments: {
              capturedMinor: 120000,
              refundedMinor: 1200,
              methods: [{ method: "card", count: 30, totalMinor: 90000 }],
            },
          },
        ],
        totals: {
          currency: "USD",
          orders: 42,
          cancelled: 1,
          grossMinor: 128000,
          discountMinor: 4200,
          netMinor: 123800,
          avgTicketMinor: 2948,
          channels: { dine_in: 30, takeaway: 8, delivery: 4 },
          delta: {
            ordersPct: 12.5,
            grossPct: 9.1,
            netPct: 8.8,
            avgTicketPct: -3.1,
            cancelledPct: null,
          },
        },
        currencyTotals: [
          {
            currency: "USD",
            orders: 42,
            cancelled: 1,
            grossMinor: 128000,
            discountMinor: 4200,
            netMinor: 123800,
            avgTicketMinor: 2948,
            channels: { dine_in: 30, takeaway: 8, delivery: 4 },
            delta: {
              ordersPct: 12.5,
              grossPct: 9.1,
              netPct: 8.8,
              avgTicketPct: -3.1,
              cancelledPct: null,
            },
          },
        ],
      },
    },
  },
}

export const auditLogsContract = {
  method: "GET" as const,
  path: "/api/v1/admin/audit-logs",
  summary: "Read the workspace audit trail with filters.",
  auth: adminAuth,
  query: auditQuery,
  errors: [...errors, "VALIDATION_ERROR"] as const,
}

export const managerActivityContract = {
  method: "GET" as const,
  path: "/api/v1/manager/activity",
  summary: "Read the workspace audit feed for service oversight.",
  auth: managerAuth,
  query: auditQuery,
  errors: [
    "UNAUTHENTICATED",
    "FORBIDDEN",
    "SUBSCRIPTION_INACTIVE",
    "TENANT_NOT_FOUND",
  ] as const,
}

export const contracts = [
  financeSummaryContract,
  salesReportContract,
  menuReportContract,
  branchComparisonContract,
  auditLogsContract,
  managerActivityContract,
] as const
