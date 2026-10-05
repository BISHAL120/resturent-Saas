import assert from "node:assert/strict"
import fs from "node:fs"
import path from "node:path"
import vm from "node:vm"
import { test } from "node:test"
import { createRequire } from "node:module"
import { fileURLToPath } from "node:url"
import ts from "typescript"

const require = createRequire(import.meta.url)
const testDir = path.dirname(fileURLToPath(import.meta.url))

// Exercise the actual mock query/mutation functions without mounting React.
// Every test gets fresh module stores, as a browser reload would.
function fixture() {
  const cache = new Map()
  const qkeys = new Proxy(
    {},
    {
      get: (_, domain) =>
        new Proxy(
          {},
          {
            get:
              (_, name) =>
              (...args) => [domain, name, ...args],
          }
        ),
    }
  )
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
      if (id === "react") return { useCallback: (fn) => fn }
      if (id === "@tanstack/react-query")
        return {
          useMutation: (config) => config,
          useQuery: (config) => config,
          useQueryClient: () => ({ invalidateQueries() {} }),
        }
      if (id === "@/lib/api/client") return { qkeys }
      if (id.startsWith("@/") || id.startsWith(".")) {
        let target = id.startsWith("@/")
          ? path.resolve(testDir, "..", id.slice(2))
          : path.resolve(path.dirname(file), id)
        target = fs.existsSync(target + ".ts")
          ? target + ".ts"
          : path.join(target, "index.ts")
        return load(target)
      }
      return require(id)
    }
    vm.runInThisContext("(function(require,module,exports){" + code + "\n})", {
      filename: file,
    })(requireMock, mockModule, mockModule.exports)
    return mockModule.exports
  }
  return {
    data: load("lib/mock-data/index.ts"),
    ticket: load("components/waiter/queries/ticket.ts"),
    waiter: load("lib/mock-data/waiter.ts"),
    queries: load("components/dashboard/queries/orders.ts"),
    requests: load("components/dashboard/queries/service-requests.ts"),
  }
}
const line = {
  name: "Extra dish",
  quantity: 2,
  unitPrice: 1800,
  station: "kitchen",
  notes: "No onion",
  modifiers: [{ name: "Extra garnish", priceDelta: 150 }],
}

test("add customized dishes preserves an existing bill and sends notes/modifiers to kitchen", async () => {
  const { data, ticket } = fixture()
  await ticket
    .useAddOrderItems()
    .mutationFn({ orderId: "ord_104", lines: [line] })
  const order = data.mockOrders.find((o) => o.id === "ord_104")
  assert.equal(order.subtotal, 13500 + 3900)
  assert.equal(order.items.at(-1).unitPrice, 1950)
  const kitchen = data.mockKdsOrders.find((o) => o.orderId === order.id)
  assert.equal(kitchen.status, "submitted")
  assert.equal(kitchen.items[0].notes, "No onion")
  assert.deepEqual(kitchen.items[0].modifiers, line.modifiers)
})

test("paid orders gain a balance for additions without losing prior payment", async () => {
  const { data, ticket, waiter } = fixture()
  await ticket
    .useAddOrderItems()
    .mutationFn({ orderId: "ord_102", lines: [line] })
  const order = data.mockOrders.find((o) => o.id === "ord_102")
  assert.equal(order.amountPaidMinor, 7910)
  assert.equal(order.paymentStatus, "partially_paid")
  assert.equal(waiter.balanceFor(order), order.total - 7910)
  await assert.rejects(
    ticket.useClearTable().mutationFn({ orderId: order.id, tableId: "tbl_9" })
  )
})

test("serving one or all ready dishes leaves unfinished dishes in the kitchen", async () => {
  const { data, ticket } = fixture()
  await ticket
    .useAddOrderItems()
    .mutationFn({ orderId: "ord_102", lines: [line] })
  await ticket
    .useMarkServed()
    .mutationFn({ orderId: "ord_102", itemId: "item_3" })
  const order = data.mockOrders.find((o) => o.id === "ord_102")
  assert.deepEqual(
    order.items.map((it) => it.status),
    ["served", "ready", "submitted"]
  )
  await ticket.useMarkServed().mutationFn({ orderId: order.id })
  assert.equal(order.items.at(-1).status, "submitted")
  assert.equal(order.status, "submitted")
  await assert.rejects(
    ticket
      .useMarkServed()
      .mutationFn({ orderId: order.id, itemId: order.items.at(-1).id })
  )
  await ticket
    .useMarkDishReady()
    .mutationFn({ orderId: order.id, itemId: order.items.at(-1).id })
  await ticket
    .useMarkServed()
    .mutationFn({ orderId: order.id, itemId: order.items.at(-1).id })
  assert.equal(order.status, "served")
  assert.ok(
    data.mockKdsOrders
      .find((o) => o.orderId === order.id)
      .items.every((it) => it.status === "served")
  )
})

test("partial and full payment preserve seating and kitchen until explicit clearing", async () => {
  const { data, ticket, waiter, requests } = fixture()
  const order = data.mockOrders.find((o) => o.id === "ord_103")
  await ticket
    .useMarkPaid()
    .mutationFn({
      orderId: order.id,
      tableId: "tbl_6",
      amountMinor: 1000,
      method: "cash",
    })
  assert.equal(order.paymentStatus, "partially_paid")
  assert.equal(waiter.balanceFor(order), 3546)
  await ticket
    .useMarkPaid()
    .mutationFn({
      orderId: order.id,
      tableId: "tbl_6",
      amountMinor: 3546,
      method: "card",
    })
  assert.equal(order.paymentStatus, "paid")
  assert.equal(order.status, "submitted")
  assert.equal(order.paymentRecords.length, 2)
  assert.ok(waiter.mockTableSessions.some((s) => s.tableId === "tbl_6"))
  assert.ok(data.mockKdsOrders.some((o) => o.orderId === order.id))
  await assert.rejects(
    ticket.useClearTable().mutationFn({ orderId: order.id, tableId: "tbl_6" })
  )
  for (const item of order.items)
    await ticket
      .useMarkDishReady()
      .mutationFn({ orderId: order.id, itemId: item.id })
  await ticket.useMarkServed().mutationFn({ orderId: order.id })
  await ticket
    .useClearTable()
    .mutationFn({ orderId: order.id, tableId: "tbl_6" })
  assert.equal(order.status, "completed")
  assert.ok(!waiter.mockTableSessions.some((s) => s.tableId === "tbl_6"))
  assert.ok(!data.mockKdsOrders.some((o) => o.orderId === order.id))
  const calls = await requests.useServiceRequests().queryFn()
  assert.ok(
    calls.items
      .filter((r) => r.tableLabel === "Patio 2")
      .every((r) => r.status === "completed")
  )
})

test("payment rejects negative, excessive, fractional cents, and wrong-table amounts", async () => {
  const { data, ticket } = fixture()
  const pay = ticket.useMarkPaid().mutationFn
  for (const amountMinor of [-1, 0, 1.5, 4547, NaN]) {
    await assert.rejects(
      pay({ orderId: "ord_103", tableId: "tbl_6", amountMinor, method: "cash" })
    )
  }
  await assert.rejects(
    pay({
      orderId: "ord_103",
      tableId: "tbl_9",
      amountMinor: 100,
      method: "cash",
    })
  )
  assert.equal(
    data.mockOrders.find((o) => o.id === "ord_103").paymentStatus,
    "unpaid"
  )
})

test("refetch snapshots remain immutable when individual dish status changes", async () => {
  const { queries, ticket } = fixture()
  const before = await queries.useOrdersList().queryFn()
  await ticket
    .useMarkServed()
    .mutationFn({ orderId: "ord_102", itemId: "item_3" })
  const after = await queries.useOrdersList().queryFn()
  assert.equal(
    before.items.find((o) => o.id === "ord_102").items[0].status,
    "ready"
  )
  assert.equal(
    after.items.find((o) => o.id === "ord_102").items[0].status,
    "served"
  )
})

test("closed orders reject service actions, and closed tables can be freed", async () => {
  const { data, ticket, waiter } = fixture()
  const cancelled = data.mockOrders.find((o) => o.id === "ord_101")
  cancelled.status = "cancelled"
  await assert.rejects(
    ticket.useMarkServed().mutationFn({ orderId: cancelled.id })
  )
  await assert.rejects(
    ticket
      .useMarkDishReady()
      .mutationFn({ orderId: cancelled.id, itemId: "item_x" })
  )
  await assert.rejects(
    ticket.useMarkPaid().mutationFn({
      orderId: cancelled.id,
      tableId: "tbl_4",
      amountMinor: 100,
      method: "cash",
    })
  )
  await ticket
    .useClearTable()
    .mutationFn({ orderId: cancelled.id, tableId: "tbl_4" })
  assert.equal(cancelled.status, "cancelled")
  assert.ok(!waiter.mockTableSessions.some((s) => s.tableId === "tbl_4"))

  const completed = data.mockOrders.find((o) => o.id === "ord_102")
  completed.status = "completed"
  await ticket
    .useClearTable()
    .mutationFn({ orderId: completed.id, tableId: "tbl_9" })
  assert.equal(completed.status, "completed")
  assert.ok(!waiter.mockTableSessions.some((s) => s.tableId === "tbl_9"))
})
