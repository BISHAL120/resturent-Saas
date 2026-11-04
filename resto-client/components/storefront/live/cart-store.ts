"use client"

/**
 * Guest cart persisted in localStorage. One store per browser origin, which is
 * already per tenant subdomain.
 */
import * as React from "react"

import type { CartItems } from "@/lib/cart"

const STORAGE_KEY = "rmp-guest-cart-v1"

export type CartState = {
  items: CartItems
  offerCode: string | null
}

const initial: CartState = { items: {}, offerCode: null }

let state: CartState = initial
let hydrated = false
const listeners = new Set<() => void>()

function emit() {
  for (const listener of listeners) listener()
}

function persist() {
  if (typeof window === "undefined") return
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state))
  } catch {
    // Storage unavailable — keep the in-memory cart.
  }
}

function hydrate() {
  if (hydrated || typeof window === "undefined") return
  hydrated = true
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    if (!raw) return
    const parsed = JSON.parse(raw) as Partial<CartState>
    state = {
      items: parsed.items ?? {},
      offerCode: parsed.offerCode ?? null,
    }
    emit()
  } catch {
    // Malformed storage — start empty.
  }
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  hydrate()
  return () => listeners.delete(listener)
}

function setState(next: CartState) {
  state = next
  persist()
  emit()
}

export function useCart(): CartState {
  return React.useSyncExternalStore(
    subscribe,
    () => state,
    () => initial,
  )
}

export function setCartItems(items: CartItems) {
  setState({ ...state, items })
}

export function setOfferCode(offerCode: string | null) {
  setState({ ...state, offerCode })
}

export function clearCart() {
  setState(initial)
}
