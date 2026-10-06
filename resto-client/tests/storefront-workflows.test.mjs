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

// Exercise the real store-7 pricing, order, timeline and loyalty modules
// without mounting React. Every fixture gets fresh module stores.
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
      if (id === "react")
        return {
          useCallback: (fn) => fn,
          useMemo: (fn) => fn(),
          useSyncExternalStore: (_sub, get) => get(),
        }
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
    storefront: load("lib/mock-data/storefront.ts"),
    pricing: load("components/store-front-variants/store-7/lib/pricing.ts"),
    status: load("components/store-front-variants/store-7/lib/order-status.ts"),
    loyalty: load("components/store-front-variants/store-7/lib/loyalty.ts"),
    reorder: load("components/store-front-variants/store-7/lib/reorder.ts"),
    orders: load("components/store-front-variants/store-7/queries/orders.ts"),
  }
}

const config = {
  taxRateBps: 500,
  serviceChargeBps: 0,
  deliveryFeeMinor: 4000,
  freeOverMinor: 50000,
}

test("unit pricing applies variant and add-on deltas on the discounted base", () => {
  const { storefront, pricing } = fixture()
  const item = storefront.storefrontItemBySlug("margherita-pizza")
  assert.equal(item.discountPrice, 32000)
  assert.equal(pricing.effectiveBasePrice(item), 32000)
  assert.equal(pricing.unitPriceFor(item), 32000)
  assert.equal(pricing.unitPriceFor(item, "v_large"), 52000)
  assert.equal(pricing.unitPriceFor(item, "v_large", ["a_cheese"]), 58000)
  assert.equal(
    pricing.unitPriceFor(item, "v_large", ["a_cheese", "a_olives"]),
    61500
  )
})

test("cart totals add VAT and apply delivery thresholds", () => {
  const { pricing } = fixture()
  const line = {
    lineId: "l1",
    itemId: "x",
    slug: "x",
    name: "X",
    imageUrl: "",
    addonIds: [],
    addonNames: [],
    unitPrice: 20000,
    quantity: 2,
  }
  const pickup = pricing.computeTotals({
    lines: [line],
    mode: "pickup",
    config,
  })
  assert.equal(pickup.subtotal, 40000)
  assert.equal(pickup.tax, 2000)
  assert.equal(pickup.deliveryFee, 0)
  assert.equal(pickup.total, 42000)

  const delivery = pricing.computeTotals({
    lines: [line],
    mode: "delivery",
    config,
  })
  assert.equal(delivery.deliveryFee, 4000)
  assert.equal(delivery.total, 46000)
  assert.equal(delivery.freeDelivery, false)

  const big = { ...line, unitPrice: 30000 }
  const free = pricing.computeTotals({ lines: [big], mode: "delivery", config })
  assert.equal(free.freeDelivery, true)
  assert.equal(free.deliveryFee, 0)
})

test("promos: percent cap, fixed value, min-order and unknown codes", () => {
  const { storefront, pricing } = fixture()
  const offers = storefront.storefrontOffers

  const welcome = pricing.checkPromo("welcome20", 40000, offers)
  assert.equal(welcome.ok, true)
  assert.equal(welcome.discount, 8000)

  const capped = pricing.checkPromo("WELCOME20", 200000, offers)
  assert.equal(capped.ok, true)
  assert.equal(capped.discount, 20000)

  const belowMin = pricing.checkPromo("FLAT150", 40000, offers)
  assert.equal(belowMin.ok, false)

  const fixed = pricing.checkPromo("FLAT150", 100000, offers)
  assert.equal(fixed.ok, true)
  assert.equal(fixed.discount, 15000)

  const freebie = pricing.checkPromo("FREEDESSERT", 130000, offers)
  assert.equal(freebie.ok, true)
  assert.equal(freebie.discount, 0)

  const unknown = pricing.checkPromo("NOPE", 100000, offers)
  assert.equal(unknown.ok, false)
})

test("order timeline advances by elapsed time with mode-aware labels and queue", () => {
  const { status } = fixture()
  const base = 1_000_000_000_000
  const order = {
    placedAt: new Date(base).toISOString(),
    scheduledFor: null,
    mode: "dine_in",
    cancelled: false,
  }
  assert.equal(status.stageAt(order, base), "received")
  assert.equal(status.stageAt(order, base + 20_000), "confirmed")
  assert.equal(status.stageAt(order, base + 35_000), "in_queue")
  assert.equal(status.stageAt(order, base + 50_000), "preparing")
  assert.equal(status.stageAt(order, base + 95_000), "ready")
  assert.equal(status.stageAt(order, base + 125_000), "handed_over")
  assert.equal(status.stageAt(order, base + 160_000), "completed")

  assert.equal(status.stageLabel("dine_in", "handed_over"), "Served")
  assert.equal(status.stageLabel("delivery", "handed_over"), "Out for delivery")
  assert.equal(status.stageLabel("pickup", "completed"), "Picked up")

  assert.equal(status.queueAheadAt(order, base + 20_000), 2)
  assert.equal(status.queueAheadAt(order, base + 60_000), null)
  assert.equal(
    status.queueAheadAt({ ...order, mode: "delivery" }, base + 20_000),
    null
  )

  const scheduled = {
    ...order,
    scheduledFor: new Date(base + 3_600_000).toISOString(),
  }
  assert.equal(status.stageAt(scheduled, base), "received")
  assert.equal(
    status.stageAt(scheduled, base + 3_600_000 + 160_000),
    "completed"
  )

  assert.equal(status.stageAt({ ...order, cancelled: true }, base), "cancelled")
})

test("placing an order snapshots lines, prices and reference", () => {
  const { orders, pricing } = fixture()
  const lines = [
    {
      lineId: "li_1",
      itemId: "s7_m_pizza_margherita",
      slug: "margherita-pizza",
      name: "Margherita Pizza",
      imageUrl: "",
      variantId: "v_large",
      variantName: "Large",
      addonIds: ["a_cheese"],
      addonNames: ["Extra cheese"],
      unitPrice: 58000,
      quantity: 1,
      notes: "Extra crispy",
    },
  ]
  const order = orders.placeStorefrontOrder({
    lines,
    mode: "delivery",
    address: "12 Road 5, Dhanmondi",
    paymentMethod: "cash",
  })

  assert.match(order.publicReference, /^S7-\d+$/)
  assert.equal(order.subtotal, 58000)
  assert.equal(order.discount, 0)
  assert.equal(order.tax, 2900)
  assert.equal(order.deliveryFee, 0)
  assert.equal(order.total, 60900)
  assert.equal(order.lines.length, 1)
  assert.equal(order.lines[0].lineTotal, 58000)
  assert.equal(order.lines[0].notes, "Extra crispy")
  assert.equal(order.deliveryAddress, "12 Road 5, Dhanmondi")

  const fetched = orders.getStorefrontOrder(order.id)
  assert.equal(fetched?.publicReference, order.publicReference)

  orders.rateStorefrontOrder(order.id, 4)
  assert.equal(orders.getStorefrontOrder(order.id)?.rating, 4)

  // Placed orders lead the combined list (past fixtures included).
  assert.equal(orders.allStorefrontOrders()[0].id, order.id)
  assert.ok(orders.allStorefrontOrders().length >= 4)

  assert.throws(() =>
    orders.placeStorefrontOrder({
      lines: [],
      mode: "pickup",
      paymentMethod: "cash",
    })
  )
  // pricing module was loaded to keep the import graph identical.
  assert.equal(typeof pricing.computeTotals, "function")
})

test("reorder maps saved lines back to catalogue ids and skips sold out", () => {
  const { storefront, reorder } = fixture()
  const order = storefront.storefrontPastOrders.find(
    (o) => o.id === "ord_s7_1001"
  )
  const plan = reorder.reorderPlan(order, storefront.storefrontMenuItems)
  assert.equal(plan.length, 2)
  assert.equal(plan[0].item.slug, "margherita-pizza")
  assert.equal(plan[0].variantId, "v_large")
  assert.equal(plan[0].quantity, 1)
  assert.equal(plan[1].item.slug, "creamy-mushroom-pasta")
  assert.equal(plan[1].variantId, "v_reg")

  const withSoldOut = reorder.reorderPlan(
    order,
    storefront.storefrontMenuItems.map((item) =>
      item.slug === "margherita-pizza" ? { ...item, soldOut: true } : item
    )
  )
  assert.equal(withSoldOut.length, 1)
  assert.equal(withSoldOut[0].item.slug, "creamy-mushroom-pasta")
})

test("loyalty stamps, one-time redeem and visit reserve/complete", () => {
  const { loyalty, storefront } = fixture()
  const account = { ...storefront.storefrontLoyalty, redeemedRewardIds: [] }
  const reward = storefront.storefrontRewards[0]

  assert.equal(account.visitsCompleted, 6)
  assert.equal(loyalty.stampsRemaining(account), 4)
  assert.equal(loyalty.hasUnlockedReward(account), false)
  assert.equal(loyalty.canRedeem(account, reward).ok, false)

  const full = { ...account, visitsCompleted: 11 }
  assert.equal(loyalty.hasUnlockedReward(full), true)
  const redeemed = loyalty.redeemReward(full, reward)
  assert.equal(redeemed.visitsCompleted, 1)
  assert.ok(redeemed.redeemedRewardIds.includes(reward.id))
  assert.equal(loyalty.canRedeem(redeemed, reward).ok, false)

  const completed = loyalty.completeVisit({
    ...redeemed,
    pendingVisit: true,
  })
  assert.equal(completed.visitsCompleted, 2)
  assert.equal(completed.lifetimeVisits, account.lifetimeVisits + 1)
  assert.equal(completed.pendingVisit, false)

  const reserved = loyalty.reserveVisit(account)
  assert.equal(reserved.pendingVisit, true)
})
