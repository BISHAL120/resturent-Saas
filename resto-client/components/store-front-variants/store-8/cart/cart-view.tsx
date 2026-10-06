"use client"

import * as React from "react"
import Link from "next/link"
import { ShoppingBag } from "lucide-react"

import { Button } from "@/components/ui/button"
import { formatMoney } from "@/lib/storefront/format"
import {
  cartSubtotal,
  checkPromo,
  computeTotals,
} from "@/lib/storefront/pricing"
import {
  bumpLineQuantity,
  useCart,
  useCheckoutDraft,
} from "@/lib/storefront/state"
import {
  STOREFRONT_PRICING,
  useStorefrontOffers,
} from "@/components/storefront/queries/storefront"

import { DishImage, EmptyState, Stepper } from "../common/ui"
import { CartTotals } from "./totals"
import { PromoSheet } from "./promo-sheet"

/** Cart (spec §25) — line items, promo code, totals, checkout CTA. */
export function CartView() {
  const cart = useCart()
  const draft = useCheckoutDraft()
  const offers = useStorefrontOffers()
  const [promoOpen, setPromoOpen] = React.useState(false)

  const appliedOffer = React.useMemo(
    () =>
      (offers.data ?? []).find((offer) => offer.code === cart.promoCode) ??
      null,
    [offers.data, cart.promoCode]
  )

  // Surface why a stored code isn't discounting (e.g. min order no longer
  // met) — totals already refuse the discount.
  const promoIssue = React.useMemo(() => {
    if (!cart.promoCode) return null
    const check = checkPromo(
      cart.promoCode,
      cartSubtotal(cart.lines),
      offers.data ?? []
    )
    return check.ok ? null : check.reason
  }, [cart.promoCode, cart.lines, offers.data])

  const totals = React.useMemo(
    () =>
      computeTotals({
        lines: cart.lines,
        mode: draft.mode,
        offer: appliedOffer,
        config: STOREFRONT_PRICING,
      }),
    [cart.lines, draft.mode, appliedOffer]
  )

  if (cart.lines.length === 0) {
    return (
      <div className="pt-6">
        <EmptyState
          icon={<ShoppingBag className="size-6" aria-hidden />}
          title="Your cart is empty."
          description="Looks like you haven't added anything yet."
          action={
            <Button
              asChild
              className="h-11 rounded-[12px] px-6 text-[14px] font-semibold"
            >
              <Link href="/store-8/menu">Browse Menu</Link>
            </Button>
          }
        />
      </div>
    )
  }

  return (
    <div className="space-y-4 pt-3 pb-32">
      <header>
        <h1 className="text-[22px] leading-7 font-bold text-[var(--foreground)]">
          Your Cart
        </h1>
        <p className="mt-0.5 text-[13px] text-[var(--store8-text-secondary)] tabular-nums">
          {cart.lines.reduce((sum, line) => sum + line.quantity, 0)} items
        </p>
      </header>

      <ul className="space-y-1 divide-y divide-[var(--store8-border-soft)]">
        {cart.lines.map((line) => (
          <li key={line.lineId} className="flex gap-3 py-4 first:pt-1">
            <DishImage
              src={line.imageUrl}
              alt={line.name}
              className="h-16 w-16"
              sizes="64px"
            />
            <div className="min-w-0 flex-1">
              <Link
                href={`/store-8/food/${line.slug}`}
                className="text-[15px] leading-5 font-semibold text-[var(--foreground)]"
              >
                {line.name}
              </Link>
              {(line.variantName || line.addonNames.length > 0) && (
                <p className="mt-0.5 text-[12px] text-[var(--store8-text-secondary)]">
                  {[line.variantName, ...line.addonNames]
                    .filter(Boolean)
                    .join(" • ")}
                </p>
              )}
              {line.notes && (
                <p className="mt-0.5 text-[12px] text-[var(--store8-text-muted)] italic">
                  “{line.notes}”
                </p>
              )}
              <div className="mt-2 flex items-center justify-between gap-2">
                <span className="text-[15px] font-bold text-[var(--foreground)] tabular-nums">
                  {formatMoney(line.unitPrice * line.quantity)}
                </span>
                <Stepper
                  quantity={line.quantity}
                  onAdd={() => bumpLineQuantity(line.lineId, 1)}
                  onRemove={() => bumpLineQuantity(line.lineId, -1)}
                  className="scale-90"
                />
              </div>
            </div>
          </li>
        ))}
      </ul>

      <button
        type="button"
        onClick={() => setPromoOpen(true)}
        className="flex w-full items-center justify-between gap-2 rounded-[14px] border border-dashed border-[var(--brand)] bg-[var(--brand-soft)] px-3.5 py-3 text-left"
      >
        <span className="text-[14px] font-semibold text-[var(--brand)]">
          {cart.promoCode ? `Promo · ${cart.promoCode}` : "Add promo code"}
        </span>
        <span className="text-[13px] font-medium text-[var(--store8-text-secondary)]">
          {appliedOffer ? "Applied" : "View offers"}
        </span>
      </button>

      <div className="rounded-[16px] bg-card p-4 shadow-[0_1px_3px_rgba(0,0,0,0.05)]">
        <CartTotals
          totals={totals}
          mode={draft.mode}
          promoCode={appliedOffer?.code}
        />
        {promoIssue && (
          <p className="mt-2 text-[12px] font-medium text-[var(--store8-warning)]">
            {promoIssue}
          </p>
        )}
      </div>

      <div className="fixed inset-x-0 bottom-[calc(5rem+env(safe-area-inset-bottom))] z-30 border-t border-[var(--store8-border-soft)] bg-card/95 backdrop-blur">
        <div className="mx-auto w-full max-w-[1280px] px-4 py-3 sm:px-6 lg:px-8">
          <Button
            asChild
            className="h-12 w-full rounded-[12px] text-[15px] font-semibold"
          >
            <Link href="/store-8/checkout">Continue to Checkout</Link>
          </Button>
        </div>
      </div>

      <PromoSheet
        open={promoOpen}
        onOpenChange={setPromoOpen}
        subtotal={totals.subtotal}
      />
    </div>
  )
}
