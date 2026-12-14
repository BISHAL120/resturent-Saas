import { beforeEach, describe, expect, test } from "vitest"
import request from "supertest"

import { createApp } from "@/app"
import { resetRateLimits } from "@/lib/platform/rate-limit"
import { createBranch, createSignedInTenant } from "../helpers/factories"
import { prisma, resetDatabase } from "../helpers/db"
import { tenantHost, tenantOrigin } from "../helpers/http"

const app = createApp()
const DAY = 86_400_000
const PATH = "/api/v1/admin/reports/branches/comparison"

beforeEach(async () => {
  await resetDatabase()
  resetRateLimits()
})

type Tenant = Awaited<ReturnType<typeof createSignedInTenant>>

function header(tenant: Tenant) {
  return {
    Host: tenantHost(tenant.slug),
    Origin: tenantOrigin(tenant.slug),
    Cookie: tenant.cookie,
  }
}

let referenceSequence = 0

async function addOrder(input: {
  organizationId: string
  branchId: string
  status:
    "submitted" | "preparing" | "ready" | "served" | "completed" | "cancelled"
  channel?: "dine_in" | "takeaway" | "delivery"
  placedAt: Date
  subtotalMinor: number
  discountMinor?: number
  currency?: "USD" | "BDT"
  items?: Array<{
    menuItemId?: string | null
    name: string
    quantity: number
    unitPriceMinor: number
    lineTotalMinor: number
  }>
  payment?: {
    type?: "payment" | "refund"
    method?: "cash" | "card" | "wallet" | "online"
    amountMinor: number
  }
}) {
  referenceSequence += 1
  const discountMinor = input.discountMinor ?? 0
  const order = await prisma.order.create({
    data: {
      organizationId: input.organizationId,
      branchId: input.branchId,
      publicReference: "ORD-" + referenceSequence,
      status: input.status,
      paymentStatus: input.status === "cancelled" ? "unpaid" : "paid",
      channel: input.channel ?? "dine_in",
      subtotalMinor: input.subtotalMinor,
      discountMinor,
      totalMinor: Math.max(0, input.subtotalMinor - discountMinor),
      currency: input.currency ?? "USD",
      placedAt: input.placedAt,
      createdAt: input.placedAt,
      updatedAt: new Date(),
      items: {
        create: (input.items ?? []).map((item) => ({
          organizationId: input.organizationId,
          menuItemId: item.menuItemId ?? null,
          nameSnapshot: item.name,
          unitPriceMinor: item.unitPriceMinor,
          quantity: item.quantity,
          lineSubtotalMinor: item.unitPriceMinor * item.quantity,
          lineTaxMinor: 0,
          lineTotalMinor: item.lineTotalMinor,
        })),
      },
    },
    select: { id: true },
  })

  if (input.payment) {
    await prisma.payment.create({
      data: {
        organizationId: input.organizationId,
        orderId: order.id,
        type: input.payment.type ?? "payment",
        method: input.payment.method ?? "card",
        amountMinor: input.payment.amountMinor,
        status: "captured",
        reference:
          "PAY-" + referenceSequence + "-" + (input.payment.type ?? "payment"),
        createdAt: input.placedAt,
      },
    })
  }

  return order
}

function rangeQuery(from: Date, to: Date) {
  return (
    "?from=" +
    encodeURIComponent(from.toISOString()) +
    "&to=" +
    encodeURIComponent(to.toISOString())
  )
}

type BranchRow = {
  branchId: string
  name: string
  currency: string
  orders: number
  cancelled: number
  grossMinor: number
  discountMinor: number
  netMinor: number
  avgTicketMinor: number
  channels: { dine_in: number; takeaway: number; delivery: number }
  delta: Record<string, number | null>
  topItems: Array<{
    menuItemId: string | null
    name: string
    quantity: number
    revenueMinor: number
  }>
  payments: {
    capturedMinor: number
    refundedMinor: number
    methods: Array<{ method: string; count: number; totalMinor: number }>
  }
}

type Comparison = {
  mixedCurrency: boolean
  currencies: string[]
  branches: BranchRow[]
  totals: BranchRow | null
  currencyTotals: Array<BranchRow & { currency: string }>
}

describe("GET /api/v1/admin/reports/branches/comparison", () => {
  test("aggregates recognised orders, items, channels and payments per branch", async () => {
    const tenant = await createSignedInTenant({ slug: "branch-report-a" })
    const main = await createBranch(tenant.organizationId, {
      name: "Main Dining",
    })
    const riverside = await createBranch(tenant.organizationId, {
      name: "Riverside",
    })
    const now = Date.now()
    const from = new Date(now - 20 * DAY)
    const to = new Date(now + DAY)

    await addOrder({
      organizationId: tenant.organizationId,
      branchId: main.id,
      status: "completed",
      channel: "dine_in",
      placedAt: new Date(now - 2 * DAY),
      subtotalMinor: 1000,
      discountMinor: 100,
      items: [
        {
          name: "Grilled Chicken Burger",
          quantity: 2,
          unitPriceMinor: 300,
          lineTotalMinor: 600,
        },
        {
          name: "Pan-Seared Salmon",
          quantity: 1,
          unitPriceMinor: 400,
          lineTotalMinor: 400,
        },
      ],
      payment: { method: "card", amountMinor: 1000 },
    })

    await addOrder({
      organizationId: tenant.organizationId,
      branchId: main.id,
      status: "served",
      channel: "takeaway",
      placedAt: new Date(now - 3 * DAY),
      subtotalMinor: 500,
      items: [
        {
          name: "Grilled Chicken Burger",
          quantity: 1,
          unitPriceMinor: 500,
          lineTotalMinor: 500,
        },
      ],
    })

    await addOrder({
      organizationId: tenant.organizationId,
      branchId: main.id,
      status: "cancelled",
      channel: "dine_in",
      placedAt: new Date(now - 2 * DAY),
      subtotalMinor: 900,
      items: [
        {
          name: "Grilled Chicken Burger",
          quantity: 3,
          unitPriceMinor: 300,
          lineTotalMinor: 900,
        },
      ],
    })

    await prisma.payment.create({
      data: {
        organizationId: tenant.organizationId,
        orderId: (
          await prisma.order.findFirstOrThrow({
            where: {
              organizationId: tenant.organizationId,
              branchId: main.id,
              publicReference: "ORD-1",
            },
            select: { id: true },
          })
        ).id,
        type: "refund",
        method: "card",
        amountMinor: 100,
        status: "captured",
        reference: "PAY-REFUND-1",
        createdAt: new Date(now - 2 * DAY),
      },
    })

    await addOrder({
      organizationId: tenant.organizationId,
      branchId: riverside.id,
      status: "completed",
      channel: "delivery",
      placedAt: new Date(now - 4 * DAY),
      subtotalMinor: 800,
      items: [
        {
          name: "Margherita Pizza",
          quantity: 1,
          unitPriceMinor: 800,
          lineTotalMinor: 800,
        },
      ],
      payment: { method: "cash", amountMinor: 800 },
    })

    const response = await request(app)
      .get(PATH + rangeQuery(from, to))
      .set(header(tenant))

    expect(response.status).toBe(200)
    const data = response.body.data as Comparison
    expect(data.branches).toHaveLength(2)

    const mainRow = data.branches.find((row) => row.branchId === main.id)!
    expect(mainRow.orders).toBe(2)
    expect(mainRow.cancelled).toBe(1)
    expect(mainRow.grossMinor).toBe(1500)
    expect(mainRow.discountMinor).toBe(100)
    expect(mainRow.netMinor).toBe(1400)
    expect(mainRow.avgTicketMinor).toBe(700)
    expect(mainRow.channels).toEqual({ dine_in: 1, takeaway: 1, delivery: 0 })
    expect(mainRow.topItems).toEqual([
      expect.objectContaining({
        name: "Grilled Chicken Burger",
        quantity: 3,
        revenueMinor: 1100,
      }),
      expect.objectContaining({
        name: "Pan-Seared Salmon",
        quantity: 1,
        revenueMinor: 400,
      }),
    ])
    expect(mainRow.payments.capturedMinor).toBe(1000)
    expect(mainRow.payments.refundedMinor).toBe(100)
    expect(mainRow.payments.methods).toEqual([
      { method: "card", count: 1, totalMinor: 1000 },
    ])

    const riverRow = data.branches.find((row) => row.branchId === riverside.id)!
    expect(riverRow.orders).toBe(1)
    expect(riverRow.cancelled).toBe(0)
    expect(riverRow.grossMinor).toBe(800)
    expect(riverRow.netMinor).toBe(800)
    expect(riverRow.avgTicketMinor).toBe(800)
    expect(riverRow.channels).toEqual({
      dine_in: 0,
      takeaway: 0,
      delivery: 1,
    })
    expect(riverRow.topItems[0]).toMatchObject({
      name: "Margherita Pizza",
      quantity: 1,
      revenueMinor: 800,
    })

    expect(data.mixedCurrency).toBe(false)
    expect(data.currencies).toEqual(["USD"])
    expect(data.totals).toMatchObject({
      currency: "USD",
      orders: 3,
      cancelled: 1,
      grossMinor: 2300,
      discountMinor: 100,
      netMinor: 2200,
      avgTicketMinor: 733,
      channels: { dine_in: 1, takeaway: 1, delivery: 1 },
    })
  })

  test("computes deltas against the preceding window of equal length", async () => {
    const tenant = await createSignedInTenant({ slug: "branch-report-delta" })
    const branch = await createBranch(tenant.organizationId)
    const now = Date.now()
    const from = new Date(now - 10 * DAY)
    const to = new Date(now)

    await addOrder({
      organizationId: tenant.organizationId,
      branchId: branch.id,
      status: "completed",
      placedAt: new Date(now - 2 * DAY),
      subtotalMinor: 1000,
    })
    await addOrder({
      organizationId: tenant.organizationId,
      branchId: branch.id,
      status: "completed",
      placedAt: new Date(now - 4 * DAY),
      subtotalMinor: 500,
    })
    await addOrder({
      organizationId: tenant.organizationId,
      branchId: branch.id,
      status: "completed",
      placedAt: new Date(now - 15 * DAY),
      subtotalMinor: 1000,
    })
    await addOrder({
      organizationId: tenant.organizationId,
      branchId: branch.id,
      status: "completed",
      placedAt: new Date(now - 40 * DAY),
      subtotalMinor: 900,
    })

    const response = await request(app)
      .get(PATH + rangeQuery(from, to))
      .set(header(tenant))

    expect(response.status).toBe(200)
    const row = response.body.data.branches[0] as BranchRow
    expect(row.orders).toBe(2)
    expect(row.grossMinor).toBe(1500)
    expect(row.delta.ordersPct).toBe(100)
    expect(row.delta.grossPct).toBe(50)
    expect(row.delta.netPct).toBe(50)
    expect(row.delta.avgTicketPct).toBe(-25)
    expect(row.delta.cancelledPct).toBeNull()
  })

  test("never leaks another tenant's branches or orders", async () => {
    const tenantA = await createSignedInTenant({ slug: "branch-report-iso-a" })
    const branchA = await createBranch(tenantA.organizationId, {
      name: "Alpha Branch",
    })
    const tenantB = await createSignedInTenant({ slug: "branch-report-iso-b" })
    const branchB = await createBranch(tenantB.organizationId, {
      name: "Beta Branch",
    })
    const now = Date.now()
    const from = new Date(now - 5 * DAY)
    const to = new Date(now + DAY)

    await addOrder({
      organizationId: tenantA.organizationId,
      branchId: branchA.id,
      status: "completed",
      placedAt: new Date(now - DAY),
      subtotalMinor: 100,
    })
    await addOrder({
      organizationId: tenantB.organizationId,
      branchId: branchB.id,
      status: "completed",
      placedAt: new Date(now - DAY),
      subtotalMinor: 999,
    })

    const response = await request(app)
      .get(PATH + rangeQuery(from, to))
      .set(header(tenantA))

    expect(response.status).toBe(200)
    const data = response.body.data as Comparison
    expect(data.branches).toHaveLength(1)
    expect(data.branches[0]!.branchId).toBe(branchA.id)
    expect(data.branches[0]!.grossMinor).toBe(100)
    expect(JSON.stringify(data)).not.toContain(branchB.id)
    expect(JSON.stringify(data)).not.toContain("Beta Branch")
  })

  test("rejects waiters and unauthenticated callers", async () => {
    const waiter = await createSignedInTenant({
      slug: "branch-report-waiter",
      roles: ["Waiter"],
    })
    await createBranch(waiter.organizationId)

    const forbidden = await request(app).get(PATH).set(header(waiter))
    expect(forbidden.status).toBe(403)

    const anonymous = await request(app)
      .get(PATH)
      .set("Host", tenantHost(waiter.slug))
      .set("Origin", tenantOrigin(waiter.slug))
    expect(anonymous.status).toBe(401)
  })

  test("validates dates and defaults to the last 30 days", async () => {
    const tenant = await createSignedInTenant({ slug: "branch-report-dates" })
    const branch = await createBranch(tenant.organizationId)
    const now = Date.now()

    await addOrder({
      organizationId: tenant.organizationId,
      branchId: branch.id,
      status: "completed",
      placedAt: new Date(now - 2 * DAY),
      subtotalMinor: 200,
    })
    await addOrder({
      organizationId: tenant.organizationId,
      branchId: branch.id,
      status: "completed",
      placedAt: new Date(now - 40 * DAY),
      subtotalMinor: 500,
    })

    const invalid = await request(app)
      .get(PATH + "?from=not-a-date")
      .set(header(tenant))
    expect(invalid.status).toBe(400)

    const reversed = await request(app)
      .get(PATH + rangeQuery(new Date(now), new Date(now - DAY)))
      .set(header(tenant))
    expect(reversed.status).toBe(400)

    const tooLong = await request(app)
      .get(PATH + rangeQuery(new Date(now - 400 * DAY), new Date(now)))
      .set(header(tenant))
    expect(tooLong.status).toBe(400)

    const defaults = await request(app).get(PATH).set(header(tenant))
    expect(defaults.status).toBe(200)
    const row = defaults.body.data.branches[0] as BranchRow
    expect(row.orders).toBe(1)
    expect(row.grossMinor).toBe(200)
  })

  test("keeps currencies separate when branches use different currencies", async () => {
    const tenant = await createSignedInTenant({
      slug: "branch-report-currency",
    })
    const usd = await createBranch(tenant.organizationId, {
      name: "USD Branch",
      currency: "USD",
    })
    const bdt = await createBranch(tenant.organizationId, {
      name: "BDT Branch",
      currency: "BDT",
    })
    const now = Date.now()
    const from = new Date(now - 5 * DAY)
    const to = new Date(now + DAY)

    await addOrder({
      organizationId: tenant.organizationId,
      branchId: usd.id,
      status: "completed",
      placedAt: new Date(now - DAY),
      subtotalMinor: 1000,
      currency: "USD",
    })
    await addOrder({
      organizationId: tenant.organizationId,
      branchId: bdt.id,
      status: "completed",
      placedAt: new Date(now - DAY),
      subtotalMinor: 5000,
      currency: "BDT",
    })

    const response = await request(app)
      .get(PATH + rangeQuery(from, to))
      .set(header(tenant))

    expect(response.status).toBe(200)
    const data = response.body.data as Comparison
    expect(data.mixedCurrency).toBe(true)
    expect(data.currencies).toEqual(["BDT", "USD"])
    expect(data.totals).toBeNull()
    expect(data.currencyTotals).toHaveLength(2)
    expect(
      data.currencyTotals.find((row) => row.currency === "BDT")!.grossMinor,
    ).toBe(5000)
    expect(
      data.currencyTotals.find((row) => row.currency === "USD")!.grossMinor,
    ).toBe(1000)
  })
})
