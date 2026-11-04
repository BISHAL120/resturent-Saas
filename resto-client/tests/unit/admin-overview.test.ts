import assert from "node:assert/strict"
import { test } from "node:test"

import {
  activeOrders,
  averageOrderMinor,
  isActiveOrder,
  orderPipeline,
} from "../../components/admin/overview-format"

const order = (status: string) => ({
  id: status,
  publicReference: "ORD-" + status,
  status,
  paymentStatus: "unpaid",
  channel: "dine_in",
  tableSessionId: null,
  note: null,
  subtotalMinor: 0,
  taxMinor: 0,
  serviceChargeMinor: 0,
  tipMinor: 0,
  discountMinor: 0,
  totalMinor: 0,
  currency: "USD",
  placedAt: "2026-01-01T00:00:00.000Z",
  acceptedAt: null,
  readyAt: null,
  servedAt: null,
  completedAt: null,
  cancelledAt: null,
  cancelReason: null,
  items: [],
})

test("active order statuses exclude terminal states", () => {
  assert.equal(isActiveOrder(order("preparing")), true)
  assert.equal(isActiveOrder(order("completed")), false)
  assert.equal(isActiveOrder(order("cancelled")), false)
  assert.equal(
    activeOrders([order("submitted"), order("cancelled"), order("served")]).length,
    2,
  )
})

test("orderPipeline counts submitted, ready and in-progress orders", () => {
  const pipeline = orderPipeline([
    order("submitted"),
    order("submitted"),
    order("accepted"),
    order("preparing"),
    order("ready"),
    order("completed"),
  ])
  assert.deepEqual(pipeline, { submitted: 2, preparing: 2, ready: 1, total: 5 })
})

test("averageOrderMinor guards zero orders", () => {
  assert.equal(averageOrderMinor(1000, 4), 250)
  assert.equal(averageOrderMinor(1000, 3), 333)
  assert.equal(averageOrderMinor(1000, 0), 0)
})
