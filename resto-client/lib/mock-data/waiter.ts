/**
 * Waiter-floor fixtures.
 *
 * Mock-only Phase-1 data: who is seated where, layered on top of the shared
 * mock tables/orders. Mutated in the client session by
 * `components/waiter/queries/ticket.ts` — nothing persists across reloads.
 */
import { mockMenuItems, mockTables } from "./index"

export type DishModifier = { name: string; priceDelta: number }
export type MockPayment = {
  id: string
  amountMinor: number
  method: "cash" | "card"
  createdAt: string
}

/** Seeded paid orders have their original total captured already. */
export function paidAmountFor(order: {
  total: number
  paymentStatus: string
  amountPaidMinor?: number
}): number {
  return (
    order.amountPaidMinor ?? (order.paymentStatus === "paid" ? order.total : 0)
  )
}

export function balanceFor(order: Parameters<typeof paidAmountFor>[0]): number {
  return Math.max(0, order.total - paidAmountFor(order))
}

/** Small, dish-specific customization fixtures for the menu picker. */
export function modifiersForCategory(categoryId: string): DishModifier[] {
  if (categoryId === "cat_5") {
    return [{ name: "Vanilla ice cream", priceDelta: 300 }]
  }
  return [
    { name: "Sauce on the side", priceDelta: 0 },
    {
      name: categoryId === "cat_3" ? "Chimichurri" : "Extra garnish",
      priceDelta: 150,
    },
  ]
}

/** Dish photo lookup by name for ticket rows (null when unknown). */
export function dishImageFor(name: string): string | null {
  return mockMenuItems.find((m) => m.name === name)?.imageUrl ?? null
}

export type WaiterTableSession = {
  tableId: string
  guests: number
  seatedAt: string
  orderId: string | null
}

const TABLE_ID_BY_LABEL = new Map(
  mockTables.map((t) => [t.label, t.id] as const)
)

const minutesAgo = (m: number) =>
  new Date(Date.now() - m * 60_000).toISOString()

/**
 * Live seating for the demo floor:
 *  - Table 1  → served, bill requested (payment demo)
 *  - Table 2  → just seated, no order yet (start-order demo)
 *  - Table 4  → mid-meal, kitchen preparing
 *  - Patio 2  → order just fired to the kitchen
 *  - Table 9  → food ready to run (serve demo)
 */
export const mockTableSessions: WaiterTableSession[] = [
  { tableId: "tbl_1", guests: 2, seatedAt: minutesAgo(72), orderId: "ord_104" },
  { tableId: "tbl_2", guests: 4, seatedAt: minutesAgo(6), orderId: null },
  { tableId: "tbl_4", guests: 4, seatedAt: minutesAgo(38), orderId: "ord_101" },
  { tableId: "tbl_6", guests: 3, seatedAt: minutesAgo(15), orderId: "ord_103" },
  { tableId: "tbl_9", guests: 2, seatedAt: minutesAgo(26), orderId: "ord_102" },
]

/** Seat a table (or update the existing session for it). */
export function addTableSession(session: WaiterTableSession) {
  const existing = mockTableSessions.find((s) => s.tableId === session.tableId)
  if (existing) Object.assign(existing, session)
  else mockTableSessions.push(session)
}

/** Clear a table after payment. */
export function removeTableSession(tableId: string) {
  const idx = mockTableSessions.findIndex((s) => s.tableId === tableId)
  if (idx !== -1) mockTableSessions.splice(idx, 1)
}

/** Link an order to a table that was seated without one. */
export function linkOrderToSession(tableId: string, orderId: string) {
  const session = mockTableSessions.find((s) => s.tableId === tableId)
  if (session) session.orderId = orderId
}

/** Resolve a table id from its display label (e.g. "Table 4" → "tbl_4"). */
export function tableIdForLabel(
  label: string | null | undefined
): string | null {
  if (!label) return null
  return TABLE_ID_BY_LABEL.get(label) ?? null
}
