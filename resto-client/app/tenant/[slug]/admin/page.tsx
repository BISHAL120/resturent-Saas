/**
 * Overview page — KPI strip + active orders + low stock + recent activity.
 *
 * Multi-Tenant /admin panel Overview, powered by mock operational data
 * and real tenant session context.
 */
import * as React from "react"
import { headers } from "next/headers"
import { auth } from "@/lib/auth"
import { prisma } from "@/lib/prisma"
import {
  mockBranch,
  mockSalesSummary,
  mockOrders,
  mockKdsOrders,
  mockIngredients,
} from "@/lib/mock-data"
import { DashboardOverviewClient } from "./overview-client"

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

const ACTIVE_ORDER_STATUSES = new Set([
  "draft",
  "submitted",
  "accepted",
  "preparing",
  "ready",
  "served",
])

export default async function OverviewPage({
  params,
}: {
  params: Promise<{ slug: string }>
}) {
  const { slug } = await params
  const session = await auth.api.getSession({ headers: await headers() })
  const tenant = await prisma.organization.findUnique({
    where: { slug: slug.toLowerCase() },
    select: { name: true },
  })

  const initialData: OverviewInitial = {
    branchId: mockBranch.id,
    sales: mockSalesSummary,
    openOrders: mockOrders.filter((o) => ACTIVE_ORDER_STATUSES.has(o.status)),
    kdsOrders: mockKdsOrders,
    lowStock: mockIngredients,
    userName: session?.user?.name ?? "Restaurant Admin",
    userEmail: session?.user?.email ?? "admin@restaurant.com",
    orgName: tenant?.name ?? "Main Dining & Bar",
    error: null,
  }

  return <DashboardOverviewClient initial={initialData} />
}
