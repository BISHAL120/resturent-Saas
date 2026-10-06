"use client"

import * as React from "react"
import { TicketPercent } from "lucide-react"
import { toast } from "sonner"

import { Button } from "@/components/ui/button"
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet"
import { checkPromo } from "@/lib/storefront/pricing"
import { setCartPromo, useCart } from "@/lib/storefront/state"
import { useStorefrontOffers } from "@/components/storefront/queries/storefront"

/** Promo code bottom sheet (spec §34). */
export function PromoSheet({
  open,
  onOpenChange,
  subtotal,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  subtotal: number
}) {
  const cart = useCart()
  const offers = useStorefrontOffers()
  const [input, setInput] = React.useState(cart.promoCode ?? "")
  const [error, setError] = React.useState("")

  const applied = React.useMemo(
    () =>
      (offers.data ?? []).find((offer) => offer.code === cart.promoCode) ??
      null,
    [offers.data, cart.promoCode]
  )

  function apply(event: React.FormEvent) {
    event.preventDefault()
    if (offers.isLoading) {
      setError("Offers are still loading — try again in a moment.")
      return
    }
    const result = checkPromo(input, subtotal, offers.data ?? [])
    if (!result.ok) {
      setError(result.reason)
      return
    }
    setError("")
    setCartPromo(result.offer.code ?? null)
    toast.success(`✓ ${result.offer.code} applied`)
    onOpenChange(false)
  }

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="bottom"
        showCloseButton={false}
        className="store8-scope flex flex-col gap-0 rounded-t-[24px] border-t-0 p-0 pb-[env(safe-area-inset-bottom)]"
      >
        <SheetHeader className="border-b border-[var(--store8-border-soft)] px-5 pt-5 pb-4 text-left">
          <SheetTitle className="flex items-center gap-2 text-[18px] leading-6 font-bold text-[var(--foreground)]">
            <TicketPercent className="size-5 text-[var(--brand)]" aria-hidden />
            Promo code
          </SheetTitle>
        </SheetHeader>

        <div className="space-y-3 px-5 py-4">
          {applied ? (
            <div className="flex items-center justify-between gap-3 rounded-[12px] border border-[var(--brand)] bg-[var(--brand-soft)] p-3.5">
              <div className="min-w-0">
                <div className="text-[13px] font-bold tracking-wide text-[var(--brand)] uppercase">
                  {applied.code}
                </div>
                <div className="truncate text-[12px] text-[var(--store8-text-secondary)]">
                  {applied.title}
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setCartPromo(null)
                  setInput("")
                  toast.success("Promo removed")
                }}
                className="shrink-0 text-[12px] font-semibold text-[var(--store8-text-secondary)] uppercase"
              >
                Remove
              </button>
            </div>
          ) : (
            <form onSubmit={apply} className="flex gap-2">
              <input
                value={input}
                onChange={(event) => {
                  setInput(event.target.value.toUpperCase())
                  setError("")
                }}
                placeholder="e.g. WELCOME20"
                aria-label="Promo code"
                className="h-12 min-w-0 flex-1 rounded-[12px] bg-[var(--store8-surface)] px-3.5 font-mono text-base tracking-wide uppercase outline-none placeholder:text-[var(--store8-placeholder)] focus-visible:ring-2 focus-visible:ring-[var(--brand)] sm:text-[14px]"
              />
              <Button
                type="submit"
                className="h-12 shrink-0 rounded-[12px] px-5 text-[14px] font-semibold"
              >
                Apply
              </Button>
            </form>
          )}
          {error && (
            <p
              role="alert"
              className="text-[12px] font-medium text-destructive"
            >
              {error}
            </p>
          )}
        </div>
      </SheetContent>
    </Sheet>
  )
}
