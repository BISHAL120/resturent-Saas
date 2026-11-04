"use client"

/**
 * Guest storefront home — tenant menu from the guest API with a local cart.
 */
import * as React from "react"

import Link from "next/link"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { EmptyState } from "@/components/dashboard/empty-state"
import { cartCount, cartSubtotal, stepCart } from "@/lib/cart"
import { brandStyle } from "@/lib/brand"
import { formatMoney } from "@/lib/format"

import { setCartItems, useCart } from "./cart-store"
import { rememberTable } from "./storage"
import { useGuestMenu, useGuestOffers } from "./queries"

export function GuestHome() {
  const menu = useGuestMenu()
  const offers = useGuestOffers()
  const cart = useCart()
  const [categoryId, setCategoryId] = React.useState<string | null>(null)

  // QR links carry ?table=<id>; keep it for checkout.
  React.useEffect(() => {
    const tableId = new URLSearchParams(window.location.search).get("table")
    if (tableId) rememberTable(tableId)
  }, [])

  const categories = menu.data?.categories ?? []
  const active =
    categories.find((category) => category.id === categoryId) ?? categories[0] ?? null
  const items = categories.flatMap((category) => category.items)
  const count = cartCount(cart.items)
  const subtotal = cartSubtotal(cart.items, items)
  const currency = menu.data?.currency ?? "USD"
  const brandVars = brandStyle(menu.data?.primaryColor) as
    | React.CSSProperties
    | undefined

  return (
    <div
      className="mx-auto min-h-screen max-w-5xl px-4 pb-24 pt-6"
      style={brandVars}
    >
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-xs uppercase tracking-wide text-muted-foreground">
            Welcome to
          </p>
          <h1 className="text-2xl font-bold tracking-tight">
            {menu.data?.name ?? "Our restaurant"}
          </h1>
        </div>
        <nav className="flex items-center gap-2">
          <Button variant="outline" className="rounded-xl" asChild>
            <Link href="/orders">My orders</Link>
          </Button>
          <Button className="rounded-xl" asChild>
            <Link href="/cart">Cart · {count}</Link>
          </Button>
        </nav>
      </header>

      {(offers.data?.length ?? 0) > 0 && (
        <div className="mt-5 flex gap-2 overflow-x-auto pb-1">
          {offers.data?.map((offer) => (
            <div
              key={offer.id}
              className="shrink-0 rounded-xl border border-primary/30 bg-primary/5 px-3 py-2"
            >
              <p className="font-mono text-xs font-semibold text-primary">{offer.code}</p>
              <p className="text-xs text-muted-foreground">{offer.title}</p>
            </div>
          ))}
        </div>
      )}

      {menu.isError ? (
        <div className="mt-6 rounded-2xl border border-destructive/30 bg-destructive/5 p-6 space-y-3">
          <p className="text-sm text-destructive">
            {menu.error instanceof Error ? menu.error.message : "Could not load the menu."}
          </p>
          <Button variant="outline" className="rounded-xl" onClick={() => void menu.refetch()}>
            Retry
          </Button>
        </div>
      ) : menu.isPending ? (
        <div className="mt-6 grid gap-3 sm:grid-cols-2">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="h-24 animate-pulse rounded-2xl border border-border bg-muted/30" />
          ))}
        </div>
      ) : categories.length === 0 ? (
        <div className="mt-6">
          <EmptyState
            title="Menu is being prepared"
            description="No dishes are available right now. Please ask a member of staff."
          />
        </div>
      ) : (
        <>
          <div className="mt-5 flex gap-1.5 overflow-x-auto pb-1">
            {categories.map((category) => (
              <Button
                key={category.id}
                size="sm"
                variant={category.id === active?.id ? "default" : "outline"}
                className="h-8 shrink-0 rounded-lg text-xs"
                onClick={() => setCategoryId(category.id)}
              >
                {category.name}
              </Button>
            ))}
          </div>

          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            {active?.items.map((item) => (
              <article
                key={item.id}
                className="flex flex-col justify-between rounded-2xl border border-border bg-card p-4"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <h2 className="text-sm font-semibold">{item.name}</h2>
                    <span className="shrink-0 text-sm font-medium tabular-nums">
                      {formatMoney(item.priceMinor, currency)}
                    </span>
                  </div>
                  {item.description && (
                    <p className="mt-1 text-xs text-muted-foreground">{item.description}</p>
                  )}
                </div>
                <div className="mt-3 flex items-center justify-between">
                  <Badge variant="secondary" className="text-[10px]">
                    {item.station}
                  </Badge>
                  <Button
                    size="sm"
                    className="h-8 rounded-lg"
                    onClick={() =>
                      setCartItems(stepCart(cart.items, item.id, 1))
                    }
                  >
                    Add
                  </Button>
                </div>
              </article>
            ))}
          </div>
        </>
      )}

      {count > 0 && (
        <div className="fixed inset-x-0 bottom-0 border-t border-border bg-card/95 px-4 py-3 backdrop-blur">
          <div className="mx-auto flex max-w-5xl items-center justify-between gap-3">
            <p className="text-sm">
              <span className="font-semibold">{count}</span> item
              {count === 1 ? "" : "s"} · {formatMoney(subtotal, currency)}
            </p>
            <Button className="rounded-xl" asChild>
              <Link href="/cart">View cart</Link>
            </Button>
          </div>
        </div>
      )}
    </div>
  )
}