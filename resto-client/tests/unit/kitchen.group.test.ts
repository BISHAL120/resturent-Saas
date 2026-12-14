import assert from "node:assert/strict"
import { test } from "node:test"

import {
  countItems,
  formatAge,
  groupTickets,
  ticketAgeSeconds,
} from "../../components/kitchen/group"
import type { KitchenStation } from "../../components/kitchen/types"

const station = (
  name: string,
  items: Array<{
    id: string
    orderId: string
    placedAt: string
    status?: "pending" | "preparing"
  }>,
): KitchenStation => ({
  station: name,
  items: items.map((item) => ({
    id: item.id,
    orderId: item.orderId,
    publicReference: "ORD-" + item.orderId,
    tableLabel: "Table 1",
    channel: "dine_in",
    name: "Dish",
    quantity: 1,
    notes: null,
    status: item.status ?? "pending",
    station: name,
    placedAt: item.placedAt,
    ageSeconds: 0,
  })),
})

test("groupTickets groups items per order and sorts oldest first", () => {
  const grouped = groupTickets([
    station("Grill", [
      { id: "i1", orderId: "o2", placedAt: "2026-01-01T12:05:00.000Z" },
      { id: "i2", orderId: "o1", placedAt: "2026-01-01T12:00:00.000Z" },
      { id: "i3", orderId: "o1", placedAt: "2026-01-01T12:00:00.000Z" },
    ]),
    station("Bar", [{ id: "i4", orderId: "o3", placedAt: "2026-01-01T12:01:00.000Z" }]),
    { station: "Empty", items: [] },
  ])

  assert.deepEqual(
    grouped.map((entry) => entry.station),
    ["Bar", "Grill"],
  )
  assert.equal(grouped[1]?.tickets.length, 2)
  assert.equal(grouped[1]?.tickets[0]?.orderId, "o1")
  assert.equal(grouped[1]?.tickets[0]?.items.length, 2)
  assert.equal(countItems(grouped), 4)
})

test("formatAge renders mm:ss with a cap", () => {
  assert.equal(formatAge(0), "00:00")
  assert.equal(formatAge(9), "00:09")
  assert.equal(formatAge(65), "01:05")
  assert.equal(formatAge(99 * 60 + 59), "99:59")
  assert.equal(formatAge(9999 * 60), "99:00")
  assert.equal(formatAge(-5), "00:00")
})

test("ticketAgeSeconds uses placedAt and never goes negative", () => {
  const ticket = {
    orderId: "o1",
    publicReference: "ORD-1",
    tableLabel: null,
    channel: "takeaway",
    placedAt: "2026-01-01T12:00:00.000Z",
    items: [],
  }
  assert.equal(ticketAgeSeconds(ticket, Date.parse("2026-01-01T12:02:30.000Z")), 150)
  assert.equal(ticketAgeSeconds(ticket, Date.parse("2026-01-01T11:00:00.000Z")), 0)
})
