"use client"

/**
 * Guest cart — quantities, an optional offer code and a server quote.
 */
import * as React from "react"

import Link from "next/link"

import { EmptyState } from "@/components/dashboard/empty-state"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { cartCount, cartLines, cartSubtotal, stepCart } from "@/lib/cart"
import { formatMoney } from "@/lib/format"

import { clearCart, setCartItems, setOfferCode, useCart } from "./cart-store"
import { useGuestMenu, useGuestQuote } from "./queries"

export function CartView() {
  const cart = useCart()
  const menu = useGuestMenu()
  const items = cartLines(cart.items)
  const quote = useGuestQuote(items, cart.offerCode, false, items.length > 0)
  const [offerDraft, setOfferDraft] = React.useState(cart.offerCode ?? "")

  const categories = menu.data?.categories ?? []
  const menuItems = categories.flatMap((category) => category.items)
  const currency = menu.data?.currency ?? "USD"
  const subtotal = cartSubtotal(cart.items, menuItems)
  const count = cartCount(cart.items)

  function update(itemId: string, delta: number) {
    setCartItems(stepCart(cart.items, itemId, delta))
  }

  return (
    <div className="mx-auto min-h-screen max-w-3xl px-4 pb-24 pt-6">
      <header className="flex items-center justify-between gap-3">
        <div>
          <Link href="/" className="text-xs text-muted-foreground hover:underline">
            ← Back to menu
          </Link>
          <h1 className="mt-1 text-2xl font-bold tracking-tight">Your cart</h1>
        </div>
        {count > 0 && (
          <Button variant="ghost" className="rounded-xl text-destructive" onClick={clearCart}>
            Clear
          </Button>
        )}
      </header>

      {items.length === 0 ? (
        <div className="mt-6">
          <EmptyState
            title="Your cart is empty"
            description="Add something from the menu to get started."
          />
        </div>
      ) : (
        <div className="mt-5 space-y-4">
          <div className="rounded-2xl border border-border bg-card divide-y divide-border">
            {items.map((line) => {
              const item = menuItems.find((candidate) => candidate.id === line.menuItemId)
              if (!item) return null
              return (
                <div key={line.menuItemId} className="flex items-center justify-between gap-3 p-4">
                  <div className="min-w-0">
                    <p className="text-sm font-medium">{item.name}</p>
                    <p className="text-xs text-muted-foreground">
                      {formatMoney(item.priceMinor, currency)} each
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Button
                      size="sm"
                      variant="outline"
                      className="size-7 rounded-lg p-0"
                      aria-label={"Remove one " + item.name}
                      onClick={() => update(item.id, -1)}
                    >
                      −
                    </Button>
                    <span className="w-5 text-center text-sm tabular-nums">
                      {line.quantity}
                    </span>
                    <Button
                      size="sm"
                      className="size-7 rounded-lg p-0"
                      aria-label={"Add one " + item.name}
                      onClick={() => update(item.id, 1)}
                    >
                      +
                    </Button>
                  </div>
                </div>
              )
            })}
          </div>

          <div className="rounded-2xl border border-border bg-card p-4 space-y-3">
            <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
              Offer code
            </p>
            <div className="flex gap-2">
              <Input
                value={offerDraft}
                onChange={(event) => setOfferDraft(event.target.value.toUpperCase())}
                placeholder="SAVE10"
                className="rounded-xl font-mono text-sm"
                aria-label="Offer code"
              />
              <Button
                variant="outline"
                className="rounded-xl"
                onClick={() => setOfferCode(offerDraft.trim() || null)}
              >
                Apply
              </Button>
            </div>
            {cart.offerCode && (
              <p className="text-xs text-muted-foreground">
                Applied{" "}
                <span className="font-mono font-medium text-foreground">
                  {cart.offerCode}
                </span>{" "}
                ·{" "}
                <button
                  type="button"
                  className="underline"
                  onClick={() => {
                    setOfferCode(null)
                    setOfferDraft("")
                  }}
                >
                  remove
                </button>
              </p>
            )}
            {quote.isError && (
              <p className="text-xs text-destructive">
                {quote.error instanceof Error ? quote.error.message : "Offer could not be applied."}
              </p>
            )}
          </div>

          <div className="rounded-2xl border border-border bg-card p-4 space-y-2 text-sm">
            <Row label="Subtotal" value={formatMoney(quote.data?.subtotalMinor ?? subtotal, currency)} />
            {(quote.data?.discountMinor ?? 0) > 0 && (
              <Row
                label="Discount"
                value={"−" + formatMoney(quote.data?.discountMinor ?? 0, currency)}
              />
            )}
            <Row label="Tax" value={formatMoney(quote.data?.taxMinor ?? 0, currency)} />
            {(quote.data?.serviceChargeMinor ?? 0) > 0 && (
              <Row
                label="Service"
                value={formatMoney(quote.data?.serviceChargeMinor ?? 0, currency)}
              />
            )}
            <div className="flex justify-between border-t border-border pt-2 font-semibold">
              <span>Total</span>
              <span className="tabular-nums">
                {formatMoney(quote.data?.totalMinor ?? subtotal, currency)}
              </span>
            </div>
          </div>

          <Button className="w-full rounded-xl" size="lg" asChild disabled={quote.isPending}>
            <Link href="/checkout">Go to checkout</Link>
          </Button>
        </div>
      )}
    </div>
  )
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between text-muted-foreground">
      <span>{label}</span>
      <span className="tabular-nums">{value}</span>
    </div>
  )
}
