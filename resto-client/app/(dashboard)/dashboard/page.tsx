/**
 * Overview page — KPI strip + active orders + low stock + recent activity.
 *
 * Strategy:
 *   1. Server component resolves the active org + first branch and calls
 *      `/api/finance/sales`, `/api/orders`, `/api/kds`, `/api/ingredients`
 *      in parallel via the in-process server helper. No HTTP round-trip.
 *   2. The data is passed to `<DashboardOverviewClient />` which hydrates
 *      and starts TanStack Query polling (30s for KPIs, 5s for KDS/orders)
 *      so the page refreshes itself without router.refresh() calls.
 *
 * Per-endpoint failures are caught individually; a misconfigured backend
 * cannot take the whole page down.
 */
import * as React from "react"

import * as SalesRoute from "@/app/api/finance/sales/route"
import * as OrdersRoute from "@/app/api/orders/route"
import * as KdsRoute from "@/app/api/kds/route"
import * as IngredientsRoute from "@/app/api/ingredients/route"

import { ApiClientError } from "@/lib/api/client"
import { serverGet } from "@/lib/api/server"
import { getDefaultBranchId, requireOrg } from "@/lib/auth-server"

import { DashboardOverviewClient } from "./overview-client"

// ────────────────────────────────────────────────────────────────────────
// Public types — exported so the client component + tests can use them.
// ────────────────────────────────────────────────────────────────────────

export type SalesSummary = {
  branchId: string
  from: string
  to: string
  orders: {
    count: number
    grossMinor: number
    netMinor: number
    avgMinor: number
  }
  payments: {
    count: number
    capturedMinor: number
    methods: Record<string, { count: number; totalMinor: number }>
  }
  refunds: { count: number; totalMinor: number }
  taxMinor: number
  serviceChargeMinor: number
  tipMinor: number
  discountMinor: number
}

export type OrderRow = {
  id: string
  publicReference: string
  status: string
  paymentStatus: string
  tableLabel: string | null
  total: number
  placedAt: string
  orderingMode: string
  _count?: { items?: number }
  branch?: { id: string; name: string; currency: string | null } | null
}

export type KdsOrder = {
  orderId: string
  publicReference: string
  status: string
  tableLabel: string | null
  placedAt: string
  items: Array<{
    id: string
    name: string
    quantity: number
    notes: string | null
    station: string
    status: string
    modifiers: Array<{ name: string; priceDelta: number }>
  }>
}

export type Ingredient = {
  id: string
  sku: string
  name: string
  category: string | null
  baseUnit: string
  reorderLevel: number
}

export type OverviewInitial = {
  branchId: string | null
  sales: SalesSummary | null
  openOrders: OrderRow[]
  kdsOrders: KdsOrder[]
  lowStock: Ingredient[]
  userName: string
  userEmail: string
  orgName: string | null
  error: string | null
}

// ────────────────────────────────────────────────────────────────────────
// Helpers
// ────────────────────────────────────────────────────────────────────────

/**
 * "Open" orders from the customer's perspective — anything not yet
 * completed/cancelled/rejected. The Prisma enum doesn't have an
 * `open` value, so we filter client-side after the fetch.
 */
const ACTIVE_ORDER_STATUSES = new Set([
  "draft",
  "submitted",
  "accepted",
  "preparing",
  "ready",
  "served",
])

function describeError(err: unknown): string {
  if (err instanceof ApiClientError) return `${err.code}: ${err.message}`
  if (err instanceof Error) return err.message
  return String(err)
}

async function fetchInitial(): Promise<OverviewInitial> {
  let branchId: string | null = null
  let sales: SalesSummary | null = null
  let openOrders: OrderRow[] = []
  let kdsOrders: KdsOrder[] = []
  let lowStock: Ingredient[] = []
  let userName = ""
  let userEmail = ""
  let orgName: string | null = null
  const errors: string[] = []

  try {
    const { session, organizationId } = await requireOrg()
    userName = session.user.name ?? ""
    userEmail = session.user.email ?? ""
    orgName = organizationId
    branchId = await getDefaultBranchId(organizationId)

    if (branchId) {
      const [salesRes, ordersRes, kdsRes, ingredientsRes] =
        await Promise.allSettled([
          serverGet<SalesSummary>(
            SalesRoute.GET as never,
            "/api/finance/sales",
            { branchId },
          ),
          serverGet<{ items: OrderRow[]; nextCursor: string | null }>(
            OrdersRoute.GET as never,
            "/api/orders",
            { branchId, limit: 30 },
          ),
          serverGet<{ orders: KdsOrder[]; fetchedAt: string }>(
            KdsRoute.GET as never,
            "/api/kds",
            { branchId, limit: 30 },
          ),
          serverGet<Ingredient[]>(
            IngredientsRoute.GET as never,
            "/api/ingredients",
            { branchId },
          ),
        ])

      if (salesRes.status === "fulfilled") sales = salesRes.value
      else errors.push(`sales: ${describeError(salesRes.reason)}`)

      if (ordersRes.status === "fulfilled") {
        // Filter to "active" statuses client-side (no `open` enum value).
        openOrders = (ordersRes.value.items ?? [])
          .filter((o) => ACTIVE_ORDER_STATUSES.has(o.status))
          .slice(0, 8)
      } else {
        errors.push(`orders: ${describeError(ordersRes.reason)}`)
      }

      if (kdsRes.status === "fulfilled") {
        kdsOrders = kdsRes.value.orders ?? []
      } else {
        errors.push(`kds: ${describeError(kdsRes.reason)}`)
      }

      if (ingredientsRes.status === "fulfilled") {
        lowStock = (ingredientsRes.value ?? []).slice(0, 6)
      } else {
        errors.push(`ingredients: ${describeError(ingredientsRes.reason)}`)
      }
    }
  } catch (err) {
    errors.push(describeError(err))
  }

  return {
    branchId,
    sales,
    openOrders,
    kdsOrders,
    lowStock,
    userName,
    userEmail,
    orgName,
    error: errors.length ? errors.join(" · ") : null,
  }
}

// ────────────────────────────────────────────────────────────────────────
// Page (server component)
// ────────────────────────────────────────────────────────────────────────

export default async function OverviewPage() {
  const data = await fetchInitial()
  return <DashboardOverviewClient initial={data} />
}
