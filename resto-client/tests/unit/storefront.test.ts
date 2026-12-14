import assert from "node:assert/strict"
import { test } from "node:test"

import {
  featuredItems,
  filterMenuItems,
  fulfillmentLabel,
  mapsHref,
  nextOpeningLabel,
  socialEntries,
} from "../../lib/storefront"

const items = [
  { id: "a", name: "Ribeye Steak", description: "Dry-aged beef", featured: true },
  { id: "b", name: "Espresso", description: "House blend", featured: false },
  { id: "c", name: "Pancakes", description: "Maple and berries", featured: true },
]

test("filterMenuItems matches names and descriptions, case-insensitively", () => {
  assert.deepEqual(
    filterMenuItems(items, "beef").map((item) => item.id),
    ["a"],
  )
  assert.deepEqual(
    filterMenuItems(items, "  ESPRESSO ").map((item) => item.id),
    ["b"],
  )
  assert.equal(filterMenuItems(items, "").length, 3)
  assert.equal(filterMenuItems(items, "pizza").length, 0)
})

test("featuredItems flattens categories, filters and respects the limit", () => {
  const categories = [
    { items: [items[0]!, items[1]!] },
    { items: [items[2]!] },
  ]
  assert.deepEqual(
    featuredItems(categories).map((item) => item.id),
    ["a", "c"],
  )
  assert.equal(featuredItems(categories, 1).length, 1)
})

test("socialEntries drops empty links", () => {
  assert.deepEqual(
    socialEntries({ instagram: "https://instagram.com/x", website: "  " }),
    [{ key: "instagram", label: "Instagram", href: "https://instagram.com/x" }],
  )
  assert.deepEqual(socialEntries(null), [])
})

test("fulfillmentLabel is human readable", () => {
  assert.equal(fulfillmentLabel("dine_in"), "Dine-in")
  assert.equal(fulfillmentLabel("takeaway"), "Takeaway")
  assert.equal(fulfillmentLabel("delivery"), "Delivery")
  assert.equal(fulfillmentLabel("other"), "other")
})

test("nextOpeningLabel formats in the branch timezone", () => {
  const label = nextOpeningLabel("2026-01-05T09:00:00.000Z", "UTC")
  assert.ok(label?.includes("09:00"))
  assert.equal(nextOpeningLabel(null, "UTC"), null)
  assert.equal(mapsHref("12 Main Street"), "https://maps.google.com/?q=12%20Main%20Street")
})
