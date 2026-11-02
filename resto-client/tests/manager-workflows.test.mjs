import assert from "node:assert/strict"
import fs from "node:fs"
import path from "node:path"
import vm from "node:vm"
import { test } from "node:test"
import { fileURLToPath } from "node:url"
import ts from "typescript"

const testDir = path.dirname(fileURLToPath(import.meta.url))

/**
 * Load the real manager logic modules (pure TS, no React) into a VM so the
 * attention queue, payments, floor ops, operations, kitchen and activity
 * log behave exactly as they do in the app.
 */
function fixture() {
  const cache = new Map()

  function load(file) {
    file = path.resolve(testDir, "..", file)
    if (cache.has(file)) return cache.get(file).exports
    const mockModule = { exports: {} }
    cache.set(file, mockModule)
    const code = ts.transpileModule(fs.readFileSync(file, "utf8"), {
      compilerOptions: {
        module: ts.ModuleKind.CommonJS,
        target: ts.ScriptTarget.ES2020,
      },
    }).outputText
    function requireMock(id) {
      if (id.startsWith(".")) {
        let target = path.resolve(path.dirname(file), id)
        target = fs.existsSync(target + ".ts") ? target + ".ts" : target
        return load(target)
      }
      throw new Error(`Unexpected import in manager test: ${id}`)
    }
    vm.runInThisContext("(function(require,module,exports){" + code + "\n})", {
      filename: file,
    })(requireMock, mockModule, mockModule.exports)
    return mockModule.exports
  }

  return {
    attention: load("lib/manager/attention.ts"),
    payments: load("lib/manager/payments.ts"),
    events: load("lib/manager/events.ts"),
    floorOps: load("lib/manager/floor-ops.ts"),
    operations: load("lib/manager/operations.ts"),
    kitchen: load("lib/manager/kitchen.ts"),
    eta: load("lib/manager/eta.ts"),
  }
}

const NOW = Date.now()
const minutesAgo = (minutes) => new Date(NOW - minutes * 60_000).toISOString()

function order(overrides = {}) {
  return {
    id: "ord_1",
    publicReference: "ORD-1",
    status: "preparing",
    paymentStatus: "unpaid",
    orderingMode: "dine_in",
    tableLabel: "Table 4",
    total: 10000,
    amountPaidMinor: undefined,
    placedAt: minutesAgo(5),
    items: [],
    ...overrides,
  }
}

function request(overrides = {}) {
  return {
    id: "sr_1",
    tableLabel: "Table 4",
    type: "water",
    status: "new",
    priority: "normal",
    createdAt: minutesAgo(2),
    assignedToId: null,
    ...overrides,
  }
}

function table(overrides = {}) {
  return {
    id: "tbl_4",
    label: "Table 4",
    floor: "Main Floor",
    state: "seated",
    guests: 4,
    totalMinor: 10000,
    openRequests: 0,
    readyCount: 0,
    ...overrides,
  }
}

test("late detection follows stage targets and ignores terminal states", () => {
  const { attention } = fixture()
  assert.equal(
    attention.isOrderLate(
      order({ status: "submitted", placedAt: minutesAgo(6) }),
      NOW
    ),
    true
  )
  assert.equal(
    attention.isOrderLate(
      order({ status: "submitted", placedAt: minutesAgo(4) }),
      NOW
    ),
    false
  )
  assert.equal(
    attention.isOrderLate(
      order({ status: "preparing", placedAt: minutesAgo(21) }),
      NOW
    ),
    true
  )
  assert.equal(
    attention.isOrderLate(
      order({ status: "served", placedAt: minutesAgo(120) }),
      NOW
    ),
    false
  )
  assert.equal(
    attention.isOrderLate(
      order({ status: "completed", placedAt: minutesAgo(120) }),
      NOW
    ),
    false
  )
})

test("metrics count active orders, readiness, calls and balances", () => {
  const { attention } = fixture()
  const orders = [
    order({ id: "a", status: "submitted", items: [{ status: "submitted" }] }),
    order({
      id: "b",
      status: "ready",
      items: [{ status: "ready" }, { status: "served" }],
    }),
    order({ id: "c", status: "completed", paymentStatus: "paid", total: 5000 }),
    order({ id: "d", status: "cancelled", total: 9000 }),
    order({
      id: "e",
      status: "served",
      paymentStatus: "partially_paid",
      total: 8000,
      amountPaidMinor: 3000,
    }),
  ]
  const requests = [
    request({ id: "r1", createdAt: minutesAgo(12) }),
    request({ id: "r2", status: "completed" }),
  ]
  const tables = [
    table({ id: "t1", state: "seated" }),
    table({ id: "t2", state: "bill" }),
    table({ id: "t3", state: "available" }),
  ]
  const metrics = attention.computeManagerMetrics({
    orders,
    requests,
    tables,
    now: NOW,
  })
  assert.equal(metrics.activeOrders, 3)
  assert.equal(metrics.lateOrders, 0)
  assert.equal(metrics.readyAwaitingService, 1)
  assert.equal(metrics.openCalls, 1)
  assert.equal(metrics.overdueCalls, 1)
  assert.equal(metrics.occupiedTables, 2)
  assert.equal(metrics.outstandingMinor, 25000)
})

test("attention queue ranks critical items first and links to records", () => {
  const { attention } = fixture()
  const items = attention.buildAttentionQueue({
    orders: [
      order({ id: "unaccepted", status: "submitted", placedAt: minutesAgo(3) }),
      order({ id: "late", status: "preparing", placedAt: minutesAgo(30) }),
    ],
    requests: [request({ id: "overdue", createdAt: minutesAgo(15) })],
    tables: [table({ id: "tbl_9", label: "Table 9", readyCount: 2 })],
    now: NOW,
  })
  // 30m preparing ticket outranks the fresher unaccepted one at equal severity.
  assert.equal(items[0].kind, "late_order")
  const unaccepted = items.find((item) => item.kind === "unaccepted_order")
  assert.equal(unaccepted.severity, "critical")
  assert.equal(unaccepted.href, "/manager/orders/unaccepted")
  assert.ok(items.some((item) => item.kind === "ready_awaiting_service"))
  assert.equal(
    items.find((item) => item.kind === "ready_awaiting_service").href,
    "/manager/floor/tables/tbl_9"
  )
  assert.ok(items.some((item) => item.kind === "overdue_call"))
  // Critical always before warnings.
  const severities = items.map((item) => item.severity)
  assert.deepEqual(
    severities,
    [...severities].sort(
      (a, b) =>
        ({ critical: 0, warning: 1, info: 2 })[a] -
        { critical: 0, warning: 1, info: 2 }[b]
    )
  )
})

test("payments separate balances from collections and sort by balance", () => {
  const { payments } = fixture()
  const orders = [
    order({
      id: "a",
      total: 5000,
      amountPaidMinor: 5000,
      paymentStatus: "paid",
    }),
    order({
      id: "b",
      total: 10000,
      amountPaidMinor: 2000,
      paymentStatus: "partially_paid",
    }),
    order({
      id: "c",
      total: 7000,
      amountPaidMinor: 0,
      paymentStatus: "unpaid",
    }),
    order({
      id: "d",
      status: "cancelled",
      total: 9000,
      amountPaidMinor: 0,
      paymentStatus: "unpaid",
    }),
  ]
  const balances = payments.outstandingOrders(orders)
  assert.equal(balances.length, 2)
  assert.equal(balances[0].id, "b")
  assert.equal(balances[0].balanceMinor, 8000)
  assert.equal(balances[1].balanceMinor, 7000)

  const overview = payments.paymentOverview({
    orders,
    summary: {
      payments: {
        capturedMinor: 22000,
        methods: {
          cash: { count: 2, totalMinor: 5000 },
          card_online: { count: 3, totalMinor: 17000 },
        },
      },
      refunds: { count: 0, totalMinor: 0 },
    },
  })
  assert.equal(overview.outstandingMinor, 15000)
  assert.equal(overview.outstandingCount, 2)
  assert.equal(overview.methods[0].method, "card_online")
})

test("floor ops record audited blocks, cleaning and reassignment", () => {
  const { floorOps, events } = fixture()
  const before = events.listManagerEvents().length

  floorOps.blockTable({
    tableId: "tbl_2",
    tableLabel: "Table 2",
    reason: "Broken chair",
  })
  assert.equal(floorOps.getTableOverride("tbl_2").status, "blocked")
  assert.equal(floorOps.getTableOverride("tbl_2").reason, "Broken chair")
  assert.equal(events.listManagerEvents().length, before + 1)
  assert.equal(events.listManagerEvents()[0].action, "table.blocked")
  assert.equal(events.listManagerEvents()[0].reason, "Broken chair")

  floorOps.unblockTable("tbl_2", "Table 2")
  assert.equal(floorOps.getTableOverride("tbl_2"), null)

  floorOps.requestCleaning("tbl_5", "Patio 1")
  assert.equal(floorOps.getTableOverride("tbl_5").status, "cleaning")
  floorOps.completeCleaning("tbl_5", "Patio 1")
  assert.equal(floorOps.getTableOverride("tbl_5"), null)

  floorOps.reassignTable({
    tableId: "tbl_9",
    tableLabel: "Table 9",
    assigneeId: "emp_3",
    assigneeName: "Sara Chen",
  })
  assert.equal(floorOps.getTableAssignee("tbl_9"), "emp_3")
  const reassigned = events.listManagerEvents()[0]
  assert.equal(reassigned.action, "table.reassigned")
  assert.match(reassigned.detail, /Sara Chen/)

  const merged = floorOps.withManagerOverride({
    id: "tbl_2",
    state: "available",
  })
  assert.equal(merged.state, "available")
})

test("service controls pause channels, override ETA and post notices", () => {
  const { operations, events } = fixture()
  assert.equal(operations.getOperationsState().channels.delivery, true)

  operations.setChannelOpen("delivery", false, "No driver coverage")
  assert.equal(operations.getOperationsState().channels.delivery, false)
  assert.equal(
    events.listManagerEvents()[0].action,
    "operations.channel_paused"
  )
  assert.equal(events.listManagerEvents()[0].reason, "No driver coverage")

  operations.setEtaOverride(15, "Large party on the grill")
  assert.equal(operations.getOperationsState().etaOverrideMinutes, 15)
  operations.setEtaOverride(null, "Back to normal")
  assert.equal(operations.getOperationsState().etaOverrideMinutes, null)

  operations.addNotice("Table 7 birthday at 8pm", null)
  assert.equal(operations.getOperationsState().notices.length, 1)
  const noticeId = operations.getOperationsState().notices[0].id
  operations.removeNotice(noticeId)
  assert.equal(operations.getOperationsState().notices.length, 0)
  assert.equal(
    events.listManagerEvents()[0].action,
    "operations.notice_removed"
  )
})

test("kitchen station load groups open items and flags ready work", () => {
  const { kitchen } = fixture()
  const stations = kitchen.stationLoad(
    [
      {
        orderId: "o1",
        publicReference: "ORD-1",
        status: "preparing",
        tableLabel: "Table 4",
        placedAt: minutesAgo(12),
        items: [
          {
            id: "i1",
            name: "Sea Bass",
            quantity: 2,
            station: "Grill",
            status: "preparing",
          },
          {
            id: "i2",
            name: "Tagliolini",
            quantity: 1,
            station: "Mains",
            status: "ready",
          },
        ],
      },
      {
        orderId: "o2",
        publicReference: "ORD-2",
        status: "completed",
        tableLabel: "Table 9",
        placedAt: minutesAgo(60),
        items: [
          {
            id: "i3",
            name: "Ribeye",
            quantity: 1,
            station: "Grill",
            status: "served",
          },
        ],
      },
    ],
    NOW
  )
  const grill = stations.find((station) => station.station === "Grill")
  const mains = stations.find((station) => station.station === "Mains")
  assert.equal(grill.items, 1)
  assert.equal(grill.oldestMinutes, 12)
  assert.equal(mains.readyItems, 1)
  assert.equal(stations.length, 2)
})

test("ETA overrides are stored, versioned and audited", () => {
  const { eta, events } = fixture()
  assert.equal(eta.getOrderEta("ord_1"), null)
  const before = eta.orderEtaVersion()
  eta.setOrderEta({
    orderId: "ord_1",
    reference: "ORD-1",
    minutes: 10,
    reason: "Grill backlog",
  })
  assert.equal(eta.getOrderEta("ord_1").minutes, 10)
  assert.ok(eta.orderEtaVersion() > before)
  const event = events.listManagerEvents()[0]
  assert.equal(event.action, "order.eta_updated")
  assert.equal(event.reason, "Grill backlog")
  assert.match(event.detail, /\+10m/)
})
