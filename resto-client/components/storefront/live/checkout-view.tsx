"use client"

/**
 * Guest checkout — collects optional contact details, applies the offer and
 * places the order idempotently.
 */
import * as React from "react"

import Link from "next/link"
import { useRouter, useSearchParams } from "next/navigation"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { cartLines } from "@/lib/cart"
import { formatMoney } from "@/lib/format"

import { clearCart, useCart } from "./cart-store"
import { useGuestQuote, usePlaceOrder } from "./queries"
import { rememberedTable, saveOrder } from "./storage"

export function CheckoutView() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const [tableId, setTableId] = React.useState<string | undefined>(
    searchParams.get("table") ?? undefined,
  )

  React.useEffect(() => {
    if (!tableId) {
      const stored = rememberedTable()
      if (stored) setTableId(stored)
    }
  }, [tableId])

  const cart = useCart()
  const items = cartLines(cart.items)
  const quote = useGuestQuote(items, cart.offerCode, items.length > 0)
  const place = usePlaceOrder()

  const [name, setName] = React.useState("")
  const [phone, setPhone] = React.useState("")
  const [note, setNote] = React.useState("")
  const keyRef = React.useRef<string | null>(null)

  if (items.length === 0) {
    return (
      <div className="mx-auto max-w-xl px-4 py-16 text-center space-y-3">
        <h1 className="text-xl font-semibold">Your cart is empty</h1>
        <p className="text-sm text-muted-foreground">
          Add something from the menu before checking out.
        </p>
        <Button className="rounded-xl" asChild>
          <Link href="/">Back to menu</Link>
        </Button>
      </div>
    )
  }

  const currency = quote.data?.currency ?? "USD"

  return (
    <div className="mx-auto max-w-xl px-4 pb-24 pt-6">
      <Link href="/cart" className="text-xs text-muted-foreground hover:underline">
        ← Back to cart
      </Link>
      <h1 className="mt-1 text-2xl font-bold tracking-tight">Checkout</h1>

      <form
        className="mt-5 space-y-4"
        onSubmit={(event) => {
          event.preventDefault()
          if (!keyRef.current) keyRef.current = crypto.randomUUID()
          place.mutate(
            {
              items,
              idempotencyKey: keyRef.current,
              ...(tableId ? { tableId } : {}),
              ...(cart.offerCode ? { offerCode: cart.offerCode } : {}),
              ...(name.trim() ? { guestName: name.trim() } : {}),
              ...(phone.trim() ? { guestPhone: phone.trim() } : {}),
              ...(note.trim() ? { note: note.trim() } : {}),
            },
            {
              onSuccess: (data) => {
                saveOrder({
                  reference: data.order.publicReference,
                  token: data.trackingToken,
                  placedAt: data.order.placedAt,
                  totalMinor: data.order.totalMinor,
                  currency: data.order.currency,
                })
                clearCart()
                router.push("/orders/" + data.order.publicReference)
              },
            },
          )
        }}
      >
        <div className="space-y-3 rounded-2xl border border-border bg-card p-4">
          <div>
            <label className="block text-xs font-medium" htmlFor="guest-name">
              Name (optional)
            </label>
            <Input
              id="guest-name"
              value={name}
              onChange={(event) => setName(event.target.value)}
              className="mt-1 rounded-xl"
            />
          </div>
          <div>
            <label className="block text-xs font-medium" htmlFor="guest-phone">
              Phone (optional)
            </label>
            <Input
              id="guest-phone"
              type="tel"
              value={phone}
              onChange={(event) => setPhone(event.target.value)}
              className="mt-1 rounded-xl"
            />
          </div>
          <div>
            <label className="block text-xs font-medium" htmlFor="guest-note">
              Note for the kitchen (optional)
            </label>
            <textarea
              id="guest-note"
              value={note}
              onChange={(event) => setNote(event.target.value)}
              rows={2}
              className="mt-1 w-full rounded-xl border border-border bg-card px-3 py-2 text-sm"
            />
          </div>
          <p className="text-xs text-muted-foreground">
            {tableId ? "Dine-in order for your table." : "Takeaway order."}
          </p>
        </div>

        <div className="space-y-2 rounded-2xl border border-border bg-card p-4 text-sm">
          {quote.data?.lines.map((line) => (
            <div key={line.menuItemId} className="flex justify-between">
              <span className="text-muted-foreground">
                {line.quantity}× {line.name}
              </span>
              <span className="tabular-nums">
                {formatMoney(line.lineTotalMinor, currency)}
              </span>
            </div>
          ))}
          {(quote.data?.discountMinor ?? 0) > 0 && (
            <div className="flex justify-between text-emerald-600">
              <span>Discount ({quote.data?.offer?.code})</span>
              <span className="tabular-nums">
                −{formatMoney(quote.data?.discountMinor ?? 0, currency)}
              </span>
            </div>
          )}
          <div className="flex justify-between border-t border-border pt-2 font-semibold">
            <span>Total</span>
            <span className="tabular-nums">
              {formatMoney(quote.data?.totalMinor ?? 0, currency)}
            </span>
          </div>
        </div>

        {place.isError && (
          <p className="text-sm text-destructive">
            {place.error instanceof Error ? place.error.message : "Could not place the order."}
          </p>
        )}

        <Button
          type="submit"
          size="lg"
          className="w-full rounded-xl"
          disabled={place.isPending}
        >
          {place.isPending ? "Placing order…" : "Place order"}
        </Button>
      </form>
    </div>
  )
}