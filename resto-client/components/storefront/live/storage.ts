"use client"

/** Guest order receipts kept in localStorage so tracking survives reloads. */
export type SavedOrder = {
  reference: string
  token: string
  placedAt: string
  totalMinor: number
  currency: string
}

const STORAGE_KEY = "rmp-guest-orders-v1"

function read(): SavedOrder[] {
  if (typeof window === "undefined") return []
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw) as SavedOrder[]
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

function write(orders: SavedOrder[]) {
  if (typeof window === "undefined") return
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(orders.slice(0, 20)))
  } catch {
    // Storage unavailable — tracking still works for this session.
  }
}

export function saveOrder(order: SavedOrder) {
  const existing = read().filter((entry) => entry.reference !== order.reference)
  write([order, ...existing])
}

export function tokenFor(reference: string): string | null {
  return read().find((entry) => entry.reference === reference)?.token ?? null
}

export function savedOrders(): SavedOrder[] {
  return read()
}
const TABLE_KEY = "rmp-guest-table-v1"

/** Remember the QR table context across menu → cart → checkout. */
export function rememberTable(tableId: string) {
  try {
    window.sessionStorage.setItem(TABLE_KEY, tableId)
  } catch {
    // Storage unavailable.
  }
}

export function rememberedTable(): string | null {
  try {
    return window.sessionStorage.getItem(TABLE_KEY)
  } catch {
    return null
  }
}
