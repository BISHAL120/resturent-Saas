"use client"

/**
 * Shared storefront client state — small persisted external stores built on
 * `useSyncExternalStore` (no extra dependencies). Cart, favourites, guest
 * identity, table context, loyalty progress and locale survive refresh and
 * are shared by every storefront variant route.
 *
 * Hydration note: stores start from defaults on the server and hydrate from
 * localStorage on the first client subscription, so SSR markup matches.
 * Legacy `store7-` keys are migrated on first read (see ./storage).
 */
import * as React from "react"

import {
  storefrontAddresses,
  storefrontLoyalty,
  type StorefrontAddress,
  type StorefrontMenuItem,
  type StorefrontOrder,
} from "@/lib/mock-data/storefront"

import { MAX_LINE_QUANTITY, unitPriceFor } from "./pricing"
import { completeVisit, releaseVisit } from "./loyalty"
import { stageAt } from "./order-status"
import { translate, type Locale } from "./locales"
import { LEGACY_STOREFRONT_PREFIX, STOREFRONT_STORAGE_PREFIX } from "./storage"
import type {
  CartLine,
  CartState,
  CheckoutDraft,
  GuestProfile,
  LoyaltyStored,
  TableContext,
} from "./types"

type Store<T> = {
  get: () => T
  set: (next: T | ((prev: T) => T)) => void
  useStore: () => T
  hydrate: () => void
}

function createStore<T>(key: string, initial: T): Store<T> {
  let state = initial
  let hydrated = false
  const listeners = new Set<() => void>()
  const emit = () => {
    for (const listener of listeners) listener()
  }

  function hydrate() {
    if (hydrated || typeof window === "undefined") return
    hydrated = true
    try {
      // Read the current namespace, falling back to the legacy `store7-`
      // keys so existing sessions keep their state after the rename.
      const currentKey = STOREFRONT_STORAGE_PREFIX + key
      const legacyKey = LEGACY_STOREFRONT_PREFIX + key
      const currentRaw = window.localStorage.getItem(currentKey)
      const raw = currentRaw ?? window.localStorage.getItem(legacyKey)
      if (raw == null) return
      const parsed = JSON.parse(raw) as T
      const mergeObjects =
        parsed !== null &&
        typeof parsed === "object" &&
        !Array.isArray(parsed) &&
        initial !== null &&
        typeof initial === "object" &&
        !Array.isArray(initial)
      state = (
        mergeObjects
          ? { ...(initial as object), ...(parsed as object) }
          : parsed
      ) as T
      // Migrate once: rewrite under the current key, drop the legacy key.
      if (currentRaw == null) persist()
      try {
        window.localStorage.removeItem(legacyKey)
      } catch {
        // Ignore — the legacy key is already read.
      }
      emit()
    } catch {
      // Malformed storage — keep defaults.
    }
  }

  function persist() {
    if (typeof window === "undefined") return
    try {
      window.localStorage.setItem(
        STOREFRONT_STORAGE_PREFIX + key,
        JSON.stringify(state)
      )
    } catch {
      // Storage unavailable — the session still works in memory.
    }
  }

  return {
    get: () => state,
    set: (next) => {
      const value =
        typeof next === "function" ? (next as (prev: T) => T)(state) : next
      if (value === state) return
      state = value
      persist()
      emit()
    },
    hydrate,
    useStore: () =>
      React.useSyncExternalStore(
        (listener) => {
          listeners.add(listener)
          hydrate()
          return () => {
            listeners.delete(listener)
          }
        },
        () => state,
        () => state
      ),
  }
}

// ────────────────────────────────────────────────────────────────────────
// Stores
// ────────────────────────────────────────────────────────────────────────

export const cartStore = createStore<CartState>("cart", {
  lines: [],
  orderNote: "",
  promoCode: null,
})

export const favoritesStore = createStore<string[]>("favorites", [])

export const guestStore = createStore<GuestProfile>("guest", {
  visitorId: "",
  name: "",
  phone: "",
  email: "",
})

export const tableStore = createStore<TableContext>("table", {
  tableLabel: null,
})

export const recentsStore = createStore<string[]>("recents", [])

export const loyaltyStore = createStore<LoyaltyStored>("loyalty", {
  ...storefrontLoyalty,
  redeemedRewardIds: [],
})

export const localeStore = createStore<Locale>("locale", "en")

export const notificationReadStore = createStore<string[]>("ntf-read", [])

export const checkoutStore = createStore<CheckoutDraft>("checkout", {
  mode: "delivery",
  addressId: null,
  tableLabel: null,
  scheduledFor: null,
  paymentMethod: "cash",
})

export const addressStore = createStore<StorefrontAddress[]>(
  "addresses",
  storefrontAddresses.map((address) => ({ ...address }))
)

// ────────────────────────────────────────────────────────────────────────
// Hooks
// ────────────────────────────────────────────────────────────────────────

export function useCart(): CartState {
  return cartStore.useStore()
}

export function useCartCount(): number {
  const cart = useCart()
  return cart.lines.reduce((sum, line) => sum + line.quantity, 0)
}

export function useFavorites(): string[] {
  return favoritesStore.useStore()
}

export function useGuest(): GuestProfile {
  return guestStore.useStore()
}

export function useTableContext(): TableContext {
  return tableStore.useStore()
}

export function useLoyalty(): LoyaltyStored {
  return loyaltyStore.useStore()
}

export function useCheckoutDraft(): CheckoutDraft {
  return checkoutStore.useStore()
}

export function setCheckoutDraft(patch: Partial<CheckoutDraft>): void {
  checkoutStore.set((prev) => ({ ...prev, ...patch }))
}

export function useAddresses(): StorefrontAddress[] {
  return addressStore.useStore()
}

export function useLocale() {
  const locale = localeStore.useStore()
  const t = React.useCallback((key: string) => translate(locale, key), [locale])
  return { locale, t, setLocale: localeStore.set }
}

// ────────────────────────────────────────────────────────────────────────
// Cart actions
// ────────────────────────────────────────────────────────────────────────

export function makeLineId(
  itemId: string,
  variantId?: string,
  addonIds: readonly string[] = []
): string {
  return `li_${itemId}_${variantId ?? "base"}_${[...addonIds].sort().join("-")}`
}

export function addItemToCart(
  item: StorefrontMenuItem,
  options: {
    variantId?: string
    addonIds?: string[]
    quantity?: number
    notes?: string
  } = {}
): void {
  if (item.soldOut) return
  const { variantId, addonIds = [], quantity = 1, notes } = options
  const lineId = makeLineId(item.id, variantId, addonIds)
  const variantName = item.variants.find((v) => v.id === variantId)?.name
  const addonNames = item.addons
    .filter((a) => addonIds.includes(a.id))
    .map((a) => a.name)

  cartStore.set((prev) => {
    const existing = prev.lines.find((line) => line.lineId === lineId)
    if (existing) {
      return {
        ...prev,
        lines: prev.lines.map((line) =>
          line.lineId === lineId
            ? {
                ...line,
                quantity: Math.min(MAX_LINE_QUANTITY, line.quantity + quantity),
                notes: notes?.trim() ? notes.trim() : line.notes,
              }
            : line
        ),
      }
    }
    const line: CartLine = {
      lineId,
      itemId: item.id,
      slug: item.slug,
      name: item.name,
      imageUrl: item.imageUrl,
      variantId,
      variantName,
      addonIds,
      addonNames,
      unitPrice: unitPriceFor(item, variantId, addonIds),
      quantity: Math.min(MAX_LINE_QUANTITY, quantity),
      notes: notes?.trim() || undefined,
    }
    return { ...prev, lines: [...prev.lines, line] }
  })
}

export function setLineQuantity(lineId: string, quantity: number): void {
  cartStore.set((prev) => {
    if (quantity <= 0) {
      return { ...prev, lines: prev.lines.filter((l) => l.lineId !== lineId) }
    }
    return {
      ...prev,
      lines: prev.lines.map((line) =>
        line.lineId === lineId
          ? { ...line, quantity: Math.min(MAX_LINE_QUANTITY, quantity) }
          : line
      ),
    }
  })
}

export function clearCart(): void {
  cartStore.set((prev) => ({
    ...prev,
    lines: [],
    promoCode: null,
    orderNote: "",
  }))
}

/** Adjust a line by delta — safe under rapid taps (functional update). */
export function bumpLineQuantity(lineId: string, delta: number): void {
  cartStore.set((prev) => {
    const line = prev.lines.find((entry) => entry.lineId === lineId)
    if (!line) return prev
    const quantity = line.quantity + delta
    if (quantity <= 0) {
      return {
        ...prev,
        lines: prev.lines.filter((entry) => entry.lineId !== lineId),
      }
    }
    return {
      ...prev,
      lines: prev.lines.map((entry) =>
        entry.lineId === lineId
          ? { ...entry, quantity: Math.min(MAX_LINE_QUANTITY, quantity) }
          : entry
      ),
    }
  })
}

export function setCartPromo(code: string | null): void {
  cartStore.set((prev) => ({ ...prev, promoCode: code }))
}

export function setCartNote(note: string): void {
  cartStore.set((prev) => ({ ...prev, orderNote: note }))
}

// ────────────────────────────────────────────────────────────────────────
// Favorites / guest / table / recents / loyalty
// ────────────────────────────────────────────────────────────────────────

export function toggleFavorite(itemId: string): void {
  favoritesStore.set((prev) =>
    prev.includes(itemId)
      ? prev.filter((id) => id !== itemId)
      : [...prev, itemId]
  )
}

function newVisitorId(): string {
  const c = globalThis.crypto
  if (c && typeof c.randomUUID === "function") {
    return `vis_${c.randomUUID()}`
  }
  return `vis_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`
}

/** Generate the anonymous visitor id once, on first client visit. */
export function ensureVisitorId(): string {
  // Hydrate first so an existing guest profile is never overwritten by
  // the empty defaults on routes that don't already subscribe to it.
  guestStore.hydrate()
  const current = guestStore.get()
  if (current.visitorId) return current.visitorId
  const visitorId = newVisitorId()
  guestStore.set({ ...current, visitorId })
  return visitorId
}

export function setGuestContact(patch: Partial<GuestProfile>): void {
  guestStore.set((prev) => ({ ...prev, ...patch }))
}

export function setTableLabel(tableLabel: string | null): void {
  tableStore.set({ tableLabel })
}

export function pushRecentSearch(term: string): void {
  const trimmed = term.trim()
  if (trimmed.length < 2) return
  recentsStore.set((prev) =>
    [trimmed, ...prev.filter((t) => t !== trimmed)].slice(0, 6)
  )
}

export function redeemLoyaltyReward(
  update: (account: LoyaltyStored) => LoyaltyStored
): void {
  loyaltyStore.set(update)
}

let addressSeq = 0

export function addAddress(
  input: Omit<StorefrontAddress, "id">
): StorefrontAddress {
  const address: StorefrontAddress = { id: `addr_w${++addressSeq}`, ...input }
  addressStore.set((prev) => [...prev, address])
  return address
}

export function updateAddress(
  id: string,
  patch: Omit<StorefrontAddress, "id">
): void {
  addressStore.set((prev) =>
    prev.map((address) =>
      address.id === id ? { ...address, ...patch } : address
    )
  )
}

export function removeAddress(id: string): void {
  addressStore.set((prev) => prev.filter((address) => address.id !== id))
  checkoutStore.set((prev) =>
    prev.addressId === id ? { ...prev, addressId: null } : prev
  )
}

/**
 * Resolve a reserved loyalty visit: stamp only when the reserved order
 * itself completes, release the reservation when it is cancelled or no
 * longer exists. Other orders never earn someone else's stamp.
 */
export function syncLoyaltyWithOrders(
  orders: readonly StorefrontOrder[],
  now: number = Date.now()
): void {
  const current = loyaltyStore.get()
  if (!current.pendingVisit) return

  const reservedId = current.reservedOrderId
  if (!reservedId) {
    // Legacy reservation without an order binding — release it.
    loyaltyStore.set(releaseVisit(current))
    return
  }

  const reserved = orders.find((order) => order.id === reservedId)
  if (!reserved) return

  if (reserved.cancelled) {
    loyaltyStore.set(releaseVisit(current))
    return
  }
  if (stageAt(reserved, now) === "completed") {
    loyaltyStore.set(completeVisit(current))
  }
}
