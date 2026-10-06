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

// Exercise the real shared storefront pricing, order, timeline and loyalty
// modules without mounting React. Every fixture gets fresh module stores.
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
    brand: load("lib/storefront/brand.ts"),
    pricing: load("lib/storefront/pricing.ts"),
    status: load("lib/storefront/order-status.ts"),
    loyalty: load("lib/storefront/loyalty.ts"),
    reorder: load("lib/storefront/reorder.ts"),
    state: load("lib/storefront/state.ts"),
    storage: load("lib/storefront/storage.ts"),
    orders: load("components/storefront/queries/orders.ts"),
  }
}

/** Minimal in-memory localStorage for hydration/migration tests. */
function fakeWindow() {
  const data = new Map()
  return {
    localStorage: {
      getItem: (key) => (data.has(key) ? data.get(key) : null),
      setItem: (key, value) => data.set(key, String(value)),
      removeItem: (key) => data.delete(key),
      clear: () => data.clear(),
      key: (index) => [...data.keys()][index] ?? null,
      get length() {
        return data.size
      },
    },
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
    note: "  Gate 2, call on arrival  ",
    paymentMethod: "cash",
  })

  assert.match(order.publicReference, /^ORD-\d+$/)
  assert.equal(order.subtotal, 58000)
  assert.equal(order.discount, 0)
  assert.equal(order.tax, 2900)
  assert.equal(order.deliveryFee, 0)
  assert.equal(order.total, 60900)
  assert.equal(order.serviceChargeMinor, 0)
  assert.equal(order.note, "Gate 2, call on arrival")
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
    (o) => o.id === "ord_seed_1001"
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
    reservedOrderId: "ord_x",
  })
  assert.equal(completed.visitsCompleted, 2)
  assert.equal(completed.lifetimeVisits, account.lifetimeVisits + 1)
  assert.equal(completed.pendingVisit, false)
  assert.equal(completed.reservedOrderId, null)

  // A visit reservation is bound to its order and can be released.
  const reserved = loyalty.reserveVisit(account, "ord_42")
  assert.equal(reserved.pendingVisit, true)
  assert.equal(reserved.reservedOrderId, "ord_42")
  const released = loyalty.releaseVisit(reserved)
  assert.equal(released.pendingVisit, false)
  assert.equal(released.reservedOrderId, null)
})

test("tenant brand colors are validated, normalized and defaulted", () => {
  const { brand } = fixture()
  assert.equal(brand.DEFAULT_BRAND_COLOR, "#E5484D")
  assert.equal(brand.normalizeHexColor("#E5484D"), "#e5484d")
  assert.equal(brand.normalizeHexColor("0f766e"), "#0f766e")
  assert.equal(brand.normalizeHexColor("#abc"), "#aabbcc")
  assert.equal(brand.normalizeHexColor("red"), null)
  assert.equal(brand.normalizeHexColor("#12345"), null)
  assert.equal(brand.normalizeHexColor("#gggggg"), null)
  assert.equal(brand.normalizeHexColor("#11223344"), null)
  assert.equal(brand.normalizeHexColor(" #fff "), "#ffffff")
  assert.equal(brand.normalizeHexColor(null), null)

  assert.equal(brand.resolveBrandColor(null), "#E5484D")
  assert.equal(brand.resolveBrandColor("not-a-color"), "#E5484D")
  assert.equal(brand.resolveBrandColor("#0F766E"), "#0f766e")

  // Contrast-aware foreground keeps light brands legible.
  assert.equal(brand.brandForegroundFor("#FFD400"), "#181818")
  assert.equal(brand.brandForegroundFor("#ffffff"), "#181818")
  assert.equal(brand.brandForegroundFor("#0f766e"), "#ffffff")
  assert.equal(brand.brandForegroundFor(null), "#ffffff")
})

test("applied offers below their minimum are never discounted", () => {
  const { storefront, pricing } = fixture()
  const offer = storefront.storefrontOffers.find((o) => o.code === "FLAT150")
  assert.ok(offer)
  const line = (unitPrice) => ({
    lineId: "l1",
    itemId: "x",
    slug: "x",
    name: "X",
    imageUrl: "",
    addonIds: [],
    addonNames: [],
    unitPrice,
    quantity: 1,
  })

  assert.equal(pricing.isOfferEligible(offer, 40000), false)
  const below = pricing.computeTotals({
    lines: [line(40000)],
    mode: "pickup",
    offer,
    config,
  })
  assert.equal(below.discount, 0)
  assert.equal(below.total, 42000)

  assert.equal(pricing.isOfferEligible(offer, 100000), true)
  const above = pricing.computeTotals({
    lines: [line(100000)],
    mode: "pickup",
    offer,
    config,
  })
  assert.equal(above.discount, 15000)
  assert.equal(above.total, 89250)
})

test("a reserved loyalty visit stamps only its own order", () => {
  const { state } = fixture()
  const now = Date.now()
  const completed = {
    id: "ord_a",
    placedAt: new Date(now - 200_000).toISOString(),
    scheduledFor: null,
    mode: "dine_in",
    cancelled: false,
    lines: [],
  }
  const fresh = {
    ...completed,
    id: "ord_b",
    placedAt: new Date(now).toISOString(),
  }

  const before = state.loyaltyStore.get()
  state.loyaltyStore.set({
    ...before,
    pendingVisit: true,
    reservedOrderId: fresh.id,
  })

  // Other completed orders never earn the stamp.
  state.syncLoyaltyWithOrders([completed], now)
  assert.equal(state.loyaltyStore.get().visitsCompleted, before.visitsCompleted)

  // The reserved order completing does.
  state.syncLoyaltyWithOrders([{ ...fresh, placedAt: completed.placedAt }], now)
  const after = state.loyaltyStore.get()
  assert.equal(after.visitsCompleted, before.visitsCompleted + 1)
  assert.equal(after.pendingVisit, false)
  assert.equal(after.reservedOrderId, null)

  // A cancelled reserved order releases the reservation instead.
  state.loyaltyStore.set({
    ...after,
    pendingVisit: true,
    reservedOrderId: fresh.id,
  })
  state.syncLoyaltyWithOrders([{ ...fresh, cancelled: true }], now)
  assert.equal(state.loyaltyStore.get().pendingVisit, false)
  assert.equal(state.loyaltyStore.get().visitsCompleted, after.visitsCompleted)
})

test("legacy store7- keys migrate on first read and guest profiles survive", () => {
  const { state, storage } = fixture()
  assert.equal(storage.STOREFRONT_STORAGE_PREFIX, "storefront-")
  assert.equal(storage.LEGACY_STOREFRONT_PREFIX, "store7-")

  const win = fakeWindow()
  globalThis.window = win
  try {
    const line = {
      lineId: "l1",
      itemId: "x",
      slug: "x",
      name: "X",
      imageUrl: "",
      addonIds: [],
      addonNames: [],
      unitPrice: 20000,
      quantity: 1,
    }
    win.localStorage.setItem(
      "store7-cart",
      JSON.stringify({ lines: [line], orderNote: "note", promoCode: null })
    )
    win.localStorage.setItem(
      "store7-guest",
      JSON.stringify({
        visitorId: "vis_old",
        name: "Rahim",
        phone: "+8801700000000",
        email: "",
      })
    )

    state.cartStore.hydrate()
    assert.equal(state.cartStore.get().lines.length, 1)
    assert.equal(win.localStorage.getItem("store7-cart"), null)
    assert.ok(win.localStorage.getItem("storefront-cart"))

    // Hydrating before generating the visitor id keeps the saved profile.
    assert.equal(state.ensureVisitorId(), "vis_old")
    assert.equal(state.guestStore.get().name, "Rahim")
    assert.equal(win.localStorage.getItem("store7-guest"), null)
    assert.ok(win.localStorage.getItem("storefront-guest"))

    // Clearing the cart also drops the note so it can't leak into the
    // next order.
    state.clearCart()
    assert.equal(state.cartStore.get().orderNote, "")

    // Functional bump is safe and removes at zero.
    state.cartStore.set({ lines: [line], orderNote: "", promoCode: null })
    state.bumpLineQuantity("l1", 1)
    assert.equal(state.cartStore.get().lines[0].quantity, 2)
    state.bumpLineQuantity("l1", -2)
    assert.equal(state.cartStore.get().lines.length, 0)
  } finally {
    delete globalThis.window
  }
})
