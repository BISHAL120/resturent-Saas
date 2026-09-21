#!/usr/bin/env node
// Smoke test for KDS + Service Requests module.
// Creates a submitted order with an item, then exercises KDS polling and the
// full service-request lifecycle.

import { PrismaClient } from "@prisma/client"

const BASE = process.env.BASE ?? "http://localhost:3500"
const prisma = new PrismaClient()

const log = (label, ok, extra) => console.log(`${ok ? "PASS" : "FAIL"}  ${label}${extra ? `  ${extra}` : ""}`)
async function call(method, path, body, headers = {}) {
  const res = await fetch(`${BASE}${path}`, {
    method,
    headers: { "Content-Type": "application/json", ...headers },
    body: body ? JSON.stringify(body) : undefined,
  })
  let json
  try { json = await res.json() } catch { json = null }
  return { status: res.status, json }
}
function assertOk(label, res, expect) {
  const ok = res.status === expect && res.json?.success === true
  log(label, ok, ok ? "" : `status=${res.status} expect=${expect} body=${JSON.stringify(res.json).slice(0, 200)}`)
  return ok ? res.json.data : null
}
function assertStatus(label, res, expect) {
  const ok = res.status === expect
  log(label, ok, ok ? "" : `status=${res.status} expect=${expect} body=${JSON.stringify(res.json).slice(0, 200)}`)
  return ok
}

async function makeSubmittedOrder(branchId) {
  const visitor = await prisma.visitor.create({ data: { anonymousId: `smoke-kds-${Date.now()}` } })
  const cart = await prisma.cart.create({ data: { visitorId: visitor.id, branchId } })
  const item = await prisma.menuItem.findFirst({ where: { isSoldOut: false, visibility: "visible" } })
  await prisma.cartItem.create({
    data: { cartId: cart.id, menuItemId: item.id, name: item.name, quantity: 1, unitPrice: item.basePrice },
  })
  const submit = await call("POST", "/api/checkout/submit", {
    cartId: cart.id,
    idempotencyKey: `smoke-kds-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    tableLabel: "K1",
  }, { "x-visitor-id": visitor.id })
  if (submit.status !== 201) throw new Error("Failed to seed order")
  const order = submit.json.data
  return { order, visitor, cart, item }
}

async function main() {
  const branch = await prisma.branch.findFirst()
  if (!branch) throw new Error("Need a branch")
  const { order } = await makeSubmittedOrder(branch.id)
  log("setup", true, `order=${order.id} branch=${branch.id}`)

  // 1. KDS — list everything in the branch in submitted/accepted/preparing
  const k = await call("GET", `/api/kds?branchId=${branch.id}`)
  const kdsData = assertOk("GET /api/kds?branchId", k, 200)
  const kdsValid = kdsData?.orders?.some((o) => o.orderId === order.id)
  log("KDS contains our order", Boolean(kdsValid), `count=${kdsData?.orders?.length}`)

  // 2. KDS — filter by station
  const kStation = await call("GET", `/api/kds?branchId=${branch.id}&station=kitchen`)
  const ks = assertOk("GET /api/kds?station=kitchen", kStation, 200)
  const kStationValid = ks?.orders?.length >= 1
  log("KDS station filter", Boolean(kStationValid), `count=${ks?.orders?.length}`)

  // 3. KDS — filter by status
  const kStatus = await call("GET", `/api/kds?branchId=${branch.id}&status=submitted`)
  const ks2 = assertOk("GET /api/kds?status=submitted", kStatus, 200)
  const kStatusValid = ks2?.orders?.some((o) => o.orderId === order.id)
  log("KDS status=submitted contains order", Boolean(kStatusValid), `count=${ks2?.orders?.length}`)

  // 4. Move order to completed → should disappear from default KDS view
  for (const toStatus of ["accepted", "preparing", "ready", "served", "completed"]) {
    await call("POST", `/api/orders/${order.id}/transitions`, { toStatus })
  }
  const kAfter = await call("GET", `/api/kds?branchId=${branch.id}`)
  const ka = assertOk("GET /api/kds after completed", kAfter, 200)
  const kAfterValid = !ka?.orders?.some((o) => o.orderId === order.id)
  log("completed order dropped from KDS", Boolean(kAfterValid), `count=${ka?.orders?.length}`)

  // ───── Service Requests ─────

  // 5. Create service request (guest needs water)
  const sr = await call("POST", "/api/service-requests", {
    branchId: branch.id,
    tableLabel: "T1",
    type: "water",
    priority: "normal",
    notes: "still water",
  })
  const srData = assertOk("POST /api/service-requests", sr, 201)
  if (!srData) { await prisma.$disconnect(); process.exit(1) }

  // 6. List service requests (filter branch + status)
  const srList = await call("GET", `/api/service-requests?branchId=${branch.id}&status=new`)
  const srl = assertOk("GET /api/service-requests?status=new", srList, 200)
  const srlValid = srl?.items?.some((x) => x.id === srData.id)
  log("SR list contains new request", Boolean(srlValid), `count=${srl?.items?.length}`)

  // 7. Get by id
  const srGet = await call("GET", `/api/service-requests/${srData.id}`)
  assertOk("GET /api/service-requests/{id}", srGet, 200)

  // 8. Acknowledge
  const srAck = await call("PATCH", `/api/service-requests/${srData.id}`, {
    status: "acknowledged",
    assignedToId: "staff-123",
  })
  const srAckData = assertOk("PATCH ack", srAck, 200)
  const srAckValid = srAckData?.status === "acknowledged" && srAckData?.acknowledgedAt
  log("acknowledged + timestamp", Boolean(srAckValid), `status=${srAckData?.status}`)

  // 9. In progress
  const srIp = await call("PATCH", `/api/service-requests/${srData.id}`, {
    status: "in_progress",
  })
  const srIpData = assertOk("PATCH in_progress", srIp, 200)
  const srIpValid = srIpData?.status === "in_progress"
  log("in_progress", Boolean(srIpValid))

  // 10. Complete
  const srDone = await call("PATCH", `/api/service-requests/${srData.id}`, {
    status: "completed",
    resolutionNotes: "delivered sparkling",
  })
  const srDoneData = assertOk("PATCH completed", srDone, 200)
  const srDoneValid = srDoneData?.status === "completed" && srDoneData?.resolvedAt && srDoneData?.resolutionNotes
  log("completed + resolvedAt + notes", Boolean(srDoneValid), `resolvedAt=${srDoneData?.resolvedAt}`)

  // 11. Illegal transition: completed → in_progress should fail
  const srBad = await call("PATCH", `/api/service-requests/${srData.id}`, {
    status: "in_progress",
  })
  assertStatus("PATCH illegal completed → in_progress", srBad, 500)

  // 12. DELETE cancels
  const srNew = await call("POST", "/api/service-requests", {
    branchId: branch.id,
    type: "bill",
  })
  const srNewData = srNew.json?.data
  if (srNewData?.id) {
    const d = await call("DELETE", `/api/service-requests/${srNewData.id}`)
    assertStatus("DELETE /api/service-requests/{id}", d, 204)
    const g = await call("GET", `/api/service-requests/${srNewData.id}`)
    const gd = assertOk("GET cancelled SR", g, 200)
    const valid = gd?.status === "cancelled"
    log("DELETE soft-cancels", Boolean(valid), `status=${gd?.status}`)
  }

  // Cleanup
  await prisma.serviceRequest.deleteMany({ where: { branchId: branch.id, type: { in: ["water", "bill"] } } })
  await prisma.payment.deleteMany({ where: { orderId: order.id } })
  await prisma.orderItemModifier.deleteMany({ where: { orderItem: { orderId: order.id } } })
  await prisma.orderItem.deleteMany({ where: { orderId: order.id } })
  await prisma.orderTransition.deleteMany({ where: { orderId: order.id } })
  await prisma.order.delete({ where: { id: order.id } })
  const cart = await prisma.cart.findFirst({ where: { id: { in: (await prisma.cartItem.findMany({ where: { menuItemId: { not: undefined } } })).map((c) => c.cartId) } } })
  if (cart) {
    await prisma.cartItem.deleteMany({ where: { cartId: cart.id } })
    await prisma.cart.delete({ where: { id: cart.id } })
  }

  await prisma.$disconnect()
  console.log("\nDone.")
}

main().catch((e) => { console.error(e); prisma.$disconnect(); process.exit(1) })