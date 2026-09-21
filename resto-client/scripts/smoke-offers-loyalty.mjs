#!/usr/bin/env node
// Smoke test for Offers & Loyalty.
// Exercises: create offer, redeem, expire, loyalty auto-create account, ledger earn,
// redeem, balance updates, insufficient points rejection.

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

async function setup() {
  const branch = await prisma.branch.findFirst()
  if (!branch) throw new Error("Need a branch")
  let customer = await prisma.customer.findFirst()
  if (!customer) {
    customer = await prisma.customer.create({
      data: {
        displayName: "Smoke Tester",
        phone: `+1${Date.now()}`.slice(0, 14),
        email: `smoke-${Date.now()}@test.local`,
      },
    })
  }
  return { branch, customer }
}

async function main() {
  const { branch, customer } = await setup()
  log("setup", true, `branch=${branch.id} customer=${customer.id}`)

  // 1. Create offer (10% off)
  const o = await call("POST", "/api/offers", {
    branchId: branch.id,
    code: `SMOKE-${Date.now()}`,
    name: "Smoke 10% off",
    type: "percentage",
    valueType: "percent",
    value: 1000, // 10.00% in basis points
    minSpend: 500,
    maxRedemptions: 100,
    perCustomerLimit: 1,
  })
  const offer = assertOk("POST /api/offers", o, 201)
  if (!offer) { await prisma.$disconnect(); process.exit(1) }

  // 2. List offers
  const l = await call("GET", `/api/offers?branchId=${branch.id}`)
  const listData = assertOk("GET /api/offers?branchId", l, 200)
  const listValid = listData?.some((x) => x.id === offer.id)
  log("list offers contains new", Boolean(listValid), `count=${listData?.length}`)

  // 3. Get offer by id
  const g = await call("GET", `/api/offers/${offer.id}`)
  assertOk("GET /api/offers/{id}", g, 200)

  // 4. Redeem offer
  const r = await call("POST", `/api/offers/${offer.id}/redemptions`, {
    customerId: customer.id,
    discountAmount: 500,
  })
  assertOk("POST /api/offers/{id}/redemptions", r, 201)

  // 5. Per-customer cap → reject second redemption
  const r2 = await call("POST", `/api/offers/${offer.id}/redemptions`, {
    customerId: customer.id,
    discountAmount: 500,
  })
  assertStatus("POST redemption cap → 409", r2, 409)

  // 6. PATCH offer (pause)
  const pa = await call("PATCH", `/api/offers/${offer.id}`, { status: "paused" })
  const paData = assertOk("PATCH /api/offers/{id}", pa, 200)
  const paValid = paData?.status === "paused"
  log("PATCH status paused", Boolean(paValid))

  // 7. Cannot redeem when paused
  const r3 = await call("POST", `/api/offers/${offer.id}/redemptions`, {
    customerId: customer.id,
    discountAmount: 100,
  })
  assertStatus("redeem on paused offer → 409", r3, 409)

  // 8. Resume
  await call("PATCH", `/api/offers/${offer.id}`, { status: "active" })

  // 9. Duplicate code → 409
  const dup = await call("POST", "/api/offers", {
    branchId: branch.id,
    code: offer.code,
    name: "dup",
    type: "fixed_amount",
    valueType: "amount",
    value: 100,
  })
  assertStatus("POST duplicate code → 409", dup, 409)

  // 10. List redemptions
  const rl = await call("GET", `/api/offers/${offer.id}/redemptions`)
  const rlData = assertOk("GET /api/offers/{id}/redemptions", rl, 200)
  const rlValid = rlData?.length === 1
  log("redemptions count = 1", Boolean(rlValid), `count=${rlData?.length}`)

  // ───── LOYALTY ─────

  // 11. GET loyalty account (auto-create)
  const acc = await call("GET", `/api/loyalty/accounts/${customer.id}`)
  const accData = assertOk("GET /api/loyalty/accounts/{customerId}", acc, 200)
  const accValid = accData?.pointsBalance === 0 && accData?.tier === "bronze"
  log("account auto-create with zero balance", Boolean(accValid), `balance=${accData?.pointsBalance}`)

  // 12. Earn points
  const e1 = await call("POST", `/api/loyalty/ledger/${customer.id}`, {
    type: "earn",
    points: 500,
    sourceType: "order",
    sourceId: "smoke-order-1",
    reason: "order #1",
  })
  assertOk("POST ledger earn 500", e1, 201)

  // 13. Earn more
  const e2 = await call("POST", `/api/loyalty/ledger/${customer.id}`, {
    type: "earn",
    points: 250,
    reason: "birthday bonus",
  })
  assertOk("POST ledger earn 250", e2, 201)

  // 14. Verify balance is 750
  const acc2 = await call("GET", `/api/loyalty/accounts/${customer.id}`)
  const acc2Data = assertOk("GET account after earn", acc2, 200)
  const balanceValid = acc2Data?.pointsBalance === 750 && acc2Data?.lifetimeEarned === 750
  log("balance = 750 after earn", Boolean(balanceValid), `balance=${acc2Data?.pointsBalance}`)

  // 15. Redeem (negative)
  const re = await call("POST", `/api/loyalty/ledger/${customer.id}`, {
    type: "redeem",
    points: -200,
    sourceType: "order",
    sourceId: "smoke-order-2",
    reason: "free dessert",
  })
  assertOk("POST ledger redeem -200", re, 201)

  // 16. Verify balance = 550, lifetimeRedeemed = 200
  const acc3 = await call("GET", `/api/loyalty/accounts/${customer.id}`)
  const acc3Data = assertOk("GET account after redeem", acc3, 200)
  const balance2Valid = acc3Data?.pointsBalance === 550 && acc3Data?.lifetimeRedeemed === 200
  log("balance = 550 after redeem", Boolean(balance2Valid), `balance=${acc3Data?.pointsBalance} redeemed=${acc3Data?.lifetimeRedeemed}`)

  // 17. Try to redeem more than balance → 409
  const over = await call("POST", `/api/loyalty/ledger/${customer.id}`, {
    type: "redeem",
    points: -1000,
  })
  assertStatus("POST ledger insufficient points → 409", over, 409)

  // 18. List ledger (most recent first)
  const lg = await call("GET", `/api/loyalty/ledger/${customer.id}`)
  const lgData = assertOk("GET /api/loyalty/ledger/{customerId}", lg, 200)
  const lgValid = lgData?.items?.length === 3 && lgData?.items?.[0]?.type === "redeem"
  log("ledger has 3 entries, latest = redeem", Boolean(lgValid), `count=${lgData?.items?.length}`)

  // 19. Filter ledger by type
  const lf = await call("GET", `/api/loyalty/ledger/${customer.id}?type=earn`)
  const lfData = assertOk("GET ledger type=earn", lf, 200)
  const lfValid = lfData?.items?.length === 2
  log("ledger filter earn → 2", Boolean(lfValid), `count=${lfData?.items?.length}`)

  // 20. DELETE offer
  const d = await call("DELETE", `/api/offers/${offer.id}`)
  assertStatus("DELETE /api/offers/{id}", d, 204)
  const g2 = await call("GET", `/api/offers/${offer.id}`)
  const g2Data = assertOk("GET expired offer", g2, 200)
  const expValid = g2Data?.status === "expired"
  log("DELETE soft-expires offer", Boolean(expValid), `status=${g2Data?.status}`)

  // Cleanup
  await prisma.offerRedemption.deleteMany({ where: { offerId: offer.id } })
  await prisma.offer.delete({ where: { id: offer.id } })
  await prisma.loyaltyLedgerEntry.deleteMany({ where: { customerId: customer.id } })
  // Reset loyalty account to zero
  await prisma.loyaltyAccount.updateMany({
    where: { customerId: customer.id },
    data: { pointsBalance: 0, lifetimeEarned: 0, lifetimeRedeemed: 0, pendingBalance: 0 },
  })

  await prisma.$disconnect()
  console.log("\nDone.")
}

main().catch((e) => { console.error(e); prisma.$disconnect(); process.exit(1) })