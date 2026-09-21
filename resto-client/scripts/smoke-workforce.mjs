#!/usr/bin/env node
// Smoke test for Workforce: roles, employees, role assignment, shifts, attendance.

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

async function main() {
  const branch = await prisma.branch.findFirst()
  if (!branch) throw new Error("Need a branch")
  log("setup", true, `branch=${branch.id}`)

  // 1. Create role
  const r = await call("POST", "/api/roles", {
    name: `Smoke Role ${Date.now()}`,
    description: "smoke role",
    permissions: ["orders.view", "kitchen.view"],
  })
  const role = assertOk("POST /api/roles", r, 201)
  if (!role) { await prisma.$disconnect(); process.exit(1) }

  // 2. Duplicate role → 409
  const dup = await call("POST", "/api/roles", { name: role.name })
  assertStatus("POST duplicate role → 409", dup, 409)

  // 3. List roles
  const rl = await call("GET", "/api/roles")
  const rlData = assertOk("GET /api/roles", rl, 200)
  const rlValid = rlData?.some((x) => x.id === role.id)
  log("role list contains new", Boolean(rlValid), `count=${rlData?.length}`)

  // 4. Create employee
  const e = await call("POST", "/api/employees", {
    employeeCode: `SMK-${Date.now()}`,
    displayName: "Smoke Employee",
    phone: `+1${Date.now()}`.slice(0, 14),
    email: `smoke-emp-${Date.now()}@test.local`,
    branchId: branch.id,
    skills: ["coffee", "latte-art"],
  })
  const emp = assertOk("POST /api/employees", e, 201)
  if (!emp) { await prisma.$disconnect(); process.exit(1) }

  // 5. List employees (filter by branch)
  const el = await call("GET", `/api/employees?branchId=${branch.id}`)
  const elData = assertOk("GET /api/employees?branchId", el, 200)
  const elValid = elData?.some((x) => x.id === emp.id)
  log("employee list contains new", Boolean(elValid))

  // 6. Get employee by id
  const eg = await call("GET", `/api/employees/${emp.id}`)
  assertOk("GET /api/employees/{id}", eg, 200)

  // 7. PATCH employee skills
  const ep = await call("PATCH", `/api/employees/${emp.id}`, {
    skills: ["coffee", "latte-art", "cashier"],
  })
  const epData = assertOk("PATCH /api/employees/{id}", ep, 200)
  const epValid = epData?.skills?.length === 3
  log("PATCH skills", Boolean(epValid))

  // 8. Assign role
  const er = await call("POST", `/api/employees/${emp.id}/roles`, {
    roleId: role.id,
    branchId: branch.id,
  })
  assertOk("POST /api/employees/{id}/roles", er, 201)

  // 9. Duplicate role assignment → 409
  const erd = await call("POST", `/api/employees/${emp.id}/roles`, {
    roleId: role.id,
    branchId: branch.id,
  })
  assertStatus("POST duplicate role → 409", erd, 409)

  // 10. List active roles
  const erl = await call("GET", `/api/employees/${emp.id}/roles`)
  const erlData = assertOk("GET /api/employees/{id}/roles", erl, 200)
  const erlValid = erlData?.length === 1 && erlData[0]?.role?.name === role.name
  log("GET /api/employees/{id}/roles", Boolean(erlValid), `count=${erlData?.length}`)

  // 11. Schedule shift
  const start = new Date()
  start.setUTCHours(10, 0, 0, 0)
  const end = new Date(start)
  end.setUTCHours(18, 0, 0, 0)
  const s = await call("POST", `/api/employees/${emp.id}/shifts`, {
    branchId: branch.id,
    startsAt: start.toISOString(),
    endsAt: end.toISOString(),
    role: "server",
    station: "main-hall",
  })
  const shift = assertOk("POST /api/employees/{id}/shifts", s, 201)
  if (!shift) { await prisma.$disconnect(); process.exit(1) }

  // 12. End-before-start → 500
  const sBad = await call("POST", `/api/employees/${emp.id}/shifts`, {
    branchId: branch.id,
    startsAt: end.toISOString(),
    endsAt: start.toISOString(),
  })
  assertStatus("invalid shift window → 500", sBad, 500)

  // 13. List shifts
  const sl = await call("GET", `/api/employees/${emp.id}/shifts`)
  const slData = assertOk("GET /api/employees/{id}/shifts", sl, 200)
  const slValid = slData?.some((x) => x.id === shift.id)
  log("shift list contains new", Boolean(slValid))

  // 14. Clock in
  const a1 = await call("POST", `/api/employees/${emp.id}/attendance`, {
    action: "clock_in",
    shiftId: shift.id,
    notes: "morning",
  })
  assertOk("POST attendance clock_in", a1, 201)

  // 15. Double clock-in → 409
  const a1dup = await call("POST", `/api/employees/${emp.id}/attendance`, { action: "clock_in" })
  assertStatus("double clock_in → 409", a1dup, 409)

  // 16. Clock out
  const a2 = await call("POST", `/api/employees/${emp.id}/attendance`, { action: "clock_out" })
  const a2Data = assertOk("POST attendance clock_out", a2, 200)
  const a2Valid = a2Data?.clockOutAt
  log("clock_out timestamp", Boolean(a2Valid), `clockOutAt=${a2Data?.clockOutAt}`)

  // 17. List attendance
  const al = await call("GET", `/api/employees/${emp.id}/attendance`)
  const alData = assertOk("GET /api/employees/{id}/attendance", al, 200)
  const alValid = alData?.items?.some((x) => x.clockInAt && x.clockOutAt)
  log("attendance record has clock-in/out", Boolean(alValid))

  // Cleanup
  await prisma.attendanceRecord.deleteMany({ where: { employeeId: emp.id } })
  await prisma.shift.deleteMany({ where: { employeeId: emp.id } })
  await prisma.employeeRole.deleteMany({ where: { employeeId: emp.id } })
  await prisma.employee.delete({ where: { id: emp.id } })
  await prisma.role.delete({ where: { id: role.id } })

  await prisma.$disconnect()
  console.log("\nDone.")
}

main().catch((e) => { console.error(e); prisma.$disconnect(); process.exit(1) })