"use client"

import type { FulfilmentMode } from "@/lib/mock-data/storefront"
import { formatMoneyExact } from "@/lib/storefront/format"
import type { PriceBreakdown } from "@/lib/storefront/types"

/** Money breakdown rows (spec §25) — Subtotal, Discount, Delivery, VAT. */
export function CartTotals({
  totals,
  mode,
  promoCode,
}: {
  totals: PriceBreakdown
  mode: FulfilmentMode
  promoCode?: string | null
}) {
  return (
    <dl className="space-y-2.5 text-[14px]">
      <div className="flex items-center justify-between">
        <dt className="text-[var(--store8-text-secondary)]">Subtotal</dt>
        <dd className="font-medium text-[var(--foreground)] tabular-nums">
          {formatMoneyExact(totals.subtotal)}
        </dd>
      </div>
      {totals.discount > 0 && (
        <div className="flex items-center justify-between">
          <dt className="text-[var(--store8-text-secondary)]">
            Discount{promoCode ? ` (${promoCode})` : ""}
          </dt>
          <dd className="font-medium text-[var(--store8-success)] tabular-nums">
            −{formatMoneyExact(totals.discount)}
          </dd>
        </div>
      )}
      {mode === "delivery" && (
        <div className="flex items-center justify-between">
          <dt className="text-[var(--store8-text-secondary)]">Delivery</dt>
          <dd
            className={
              totals.freeDelivery
                ? "font-medium text-[var(--store8-success)]"
                : "font-medium text-[var(--foreground)] tabular-nums"
            }
          >
            {totals.freeDelivery
              ? "Free"
              : formatMoneyExact(totals.deliveryFee)}
          </dd>
        </div>
      )}
      <div className="flex items-center justify-between">
        <dt className="text-[var(--store8-text-secondary)]">VAT</dt>
        <dd className="font-medium text-[var(--foreground)] tabular-nums">
          {formatMoneyExact(totals.tax)}
        </dd>
      </div>
      {totals.serviceCharge > 0 && (
        <div className="flex items-center justify-between">
          <dt className="text-[var(--store8-text-secondary)]">
            Service charge
          </dt>
          <dd className="font-medium text-[var(--foreground)] tabular-nums">
            {formatMoneyExact(totals.serviceCharge)}
          </dd>
        </div>
      )}
      <div className="border-t border-dashed border-[var(--border)] pt-2.5">
        <div className="flex items-center justify-between">
          <dt className="text-[16px] font-bold text-[var(--foreground)]">
            Total
          </dt>
          <dd className="text-[16px] font-bold text-[var(--foreground)] tabular-nums">
            {formatMoneyExact(totals.total)}
          </dd>
        </div>
      </div>
    </dl>
  )
}
