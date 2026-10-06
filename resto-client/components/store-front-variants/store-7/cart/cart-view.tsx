"use client"

import * as React from "react"
import Link from "next/link"
import { TicketPercent, Trash2 } from "lucide-react"
import { toast } from "sonner"

import { Button } from "@/components/ui/button"

import { DishThumb, QuantityControl, STORE_CARD } from "../common/ui"
import { formatMoney } from "@/lib/storefront/format"
import { checkPromo, computeTotals } from "@/lib/storefront/pricing"
import {
  setCartNote,
  setCartPromo,
  setLineQuantity,
  useCart,
  useCheckoutDraft,
  useLocale,
} from "@/lib/storefront/state"
import { STOREFRONT_PRICING, useStorefrontOffers } from "@/components/storefront/queries/storefront"
import { TotalsBreakdown } from "./totals-breakdown"

/** Cart — lines, note, promo code and totals. */
export function CartView() {
  const cart = useCart()
  const { t } = useLocale()
  const draft = useCheckoutDraft()
  const offers = useStorefrontOffers()

  const [promoInput, setPromoInput] = React.useState(cart.promoCode ?? "")
  const [promoError, setPromoError] = React.useState("")

  const appliedOffer = React.useMemo(
    () =>
      (offers.data ?? []).find((offer) => offer.code === cart.promoCode) ??
      null,
    [offers.data, cart.promoCode]
  )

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

  function applyPromo(e: React.FormEvent) {
    e.preventDefault()
    const check = checkPromo(promoInput, totals.subtotal, offers.data ?? [])
    if (!check.ok) {
      setPromoError(check.reason)
      return
    }
    setPromoError("")
    setCartPromo(check.offer.code ?? null)
    toast.success(`${check.offer.code} applied`)
  }

  if (cart.lines.length === 0) {
    return (
      <div className="space-y-4 py-16 text-center">
        <div className="mx-auto grid size-16 place-items-center rounded-full bg-[var(--store-surface)] text-[28px]">
          🛒
        </div>
        <h1 className="text-[18px] font-extrabold tracking-tight text-[var(--store-ink)]">
          {t("empty.cart")}
        </h1>
        <p className="text-[12px] text-[var(--store-muted)]">
          Browse the menu and add something delicious.
        </p>
        <Button asChild className="h-11 rounded-xl px-6">
          <Link href="/store-7/menu">Browse menu</Link>
        </Button>
      </div>
    )
  }

  return (
    <div className="space-y-4 pb-28">
      <header>
        <h1 className="text-[24px] font-extrabold tracking-tight text-[var(--store-ink)]">
          Your cart
        </h1>
        <p className="mt-0.5 text-[12px] text-[var(--store-muted)]">
          {cart.lines.length} line{cart.lines.length === 1 ? "" : "s"} ·{" "}
          {cart.lines.reduce((sum, line) => sum + line.quantity, 0)} items
        </p>
      </header>

      <ul
        className={STORE_CARD + " divide-y divide-[var(--store-divider)] px-4"}
      >
        {cart.lines.map((line) => (
          <li key={line.lineId} className="flex gap-3 py-4">
            <DishThumb src={line.imageUrl} alt={line.name} size={56} />
            <div className="min-w-0 flex-1">
              <div className="flex items-start justify-between gap-2">
                <Link
                  href={`/store-7/food/${line.slug}`}
                  className="text-[14px] leading-snug font-bold text-[var(--store-ink)]"
                >
                  {line.name}
                </Link>
                <button
                  type="button"
                  aria-label={`Remove ${line.name}`}
                  onClick={() => setLineQuantity(line.lineId, 0)}
                  className="grid size-8 shrink-0 place-items-center rounded-lg text-[var(--store-muted)] hover:text-[#e84a4a]"
                >
                  <Trash2 className="size-4" aria-hidden />
                </button>
              </div>
              {(line.variantName || line.addonNames.length > 0) && (
                <p className="mt-0.5 text-[11px] text-[var(--store-muted)]">
                  {[line.variantName, ...line.addonNames]
                    .filter(Boolean)
                    .join(" · ")}
                </p>
              )}
              {line.notes && (
                <p className="mt-0.5 text-[11px] text-[var(--store-muted)] italic">
                  “{line.notes}”
                </p>
              )}
              <div className="mt-2 flex items-center justify-between gap-2">
                <span className="text-[13px] font-extrabold text-[var(--store-ink)] tabular-nums">
                  {formatMoney(line.unitPrice * line.quantity)}
                </span>
                <QuantityControl
                  quantity={line.quantity}
                  onAdd={() => setLineQuantity(line.lineId, line.quantity + 1)}
                  onRemove={() =>
                    setLineQuantity(line.lineId, line.quantity - 1)
                  }
                />
              </div>
            </div>
          </li>
        ))}
      </ul>

      <Link
        href="/store-7/menu"
        className="inline-block text-[12px] font-bold text-[#fc8019]"
      >
        + Add more items
      </Link>

      <label className="block text-[12px] font-bold text-[var(--store-ink)]">
        Order note{" "}
        <span className="font-semibold text-[var(--store-muted)]">
          (optional)
        </span>
        <textarea
          value={cart.orderNote}
          onChange={(e) => setCartNote(e.target.value)}
          rows={2}
          maxLength={250}
          placeholder="Allergies, packaging, cutlery…"
          className="mt-1 block w-full resize-none rounded-xl border border-[var(--store-divider)] bg-card p-3 text-base outline-none focus-visible:ring-2 focus-visible:ring-[#fc8019]"
        />
      </label>

      <div className={STORE_CARD + " space-y-3 p-4"}>
        <div className="flex items-center gap-2 text-[13px] font-bold text-[var(--store-ink)]">
          <TicketPercent className="size-4 text-[#fc8019]" aria-hidden />
          Promo code
        </div>
        {appliedOffer ? (
          <div className="flex items-center justify-between gap-2 rounded-xl border border-dashed border-[#fc8019]/50 bg-[#fff1e6]/50 px-3 py-2.5">
            <div className="min-w-0">
              <div className="text-[12px] font-extrabold tracking-wide text-[#b45309] uppercase">
                {appliedOffer.code}
              </div>
              <div className="truncate text-[11px] text-[var(--store-muted)]">
                {appliedOffer.title}
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                setCartPromo(null)
                setPromoInput("")
                toast.success("Promo removed")
              }}
              className="shrink-0 text-[11px] font-bold text-[var(--store-muted)] uppercase"
            >
              Remove
            </button>
          </div>
        ) : (
          <form onSubmit={applyPromo} className="flex gap-2">
            <input
              value={promoInput}
              onChange={(e) => {
                setPromoInput(e.target.value.toUpperCase())
                setPromoError("")
              }}
              placeholder="e.g. WELCOME20"
              aria-label="Promo code"
              className="h-11 min-w-0 flex-1 rounded-xl border border-[var(--store-divider)] bg-[var(--store-surface)] px-3.5 font-mono text-base tracking-wide uppercase outline-none focus-visible:ring-2 focus-visible:ring-[#fc8019] sm:text-sm"
            />
            <Button
              type="submit"
              variant="outline"
              className="h-11 shrink-0 rounded-xl px-4"
            >
              Apply
            </Button>
          </form>
        )}
        {promoError && (
          <p
            role="alert"
            className="text-[11px] font-semibold text-destructive"
          >
            {promoError}
          </p>
        )}
      </div>

      <div className={STORE_CARD + " p-4"}>
        <TotalsBreakdown
          totals={totals}
          mode={draft.mode}
          offer={appliedOffer}
        />
      </div>

      <div className="fixed inset-x-0 bottom-[calc(4.25rem+env(safe-area-inset-bottom))] z-30 border-t border-[var(--store-divider)] bg-card/95 backdrop-blur">
        <div className="mx-auto flex w-full max-w-3xl items-center gap-3 px-4 py-3">
          <div className="min-w-0 flex-1">
            <div className="text-[11px] text-[var(--store-muted)]">
              Total ·{" "}
              {draft.mode === "dine_in"
                ? "dine-in"
                : draft.mode === "pickup"
                  ? "pickup"
                  : "delivery"}
            </div>
            <div className="text-[17px] leading-tight font-extrabold text-[var(--store-ink)] tabular-nums">
              {formatMoney(totals.total)}
            </div>
          </div>
          <Button
            asChild
            className="h-12 flex-1 rounded-xl text-[13px] font-extrabold tracking-[0.06em] uppercase"
          >
            <Link href="/store-7/checkout">{t("cta.checkout")}</Link>
          </Button>
        </div>
      </div>
    </div>
  )
}
