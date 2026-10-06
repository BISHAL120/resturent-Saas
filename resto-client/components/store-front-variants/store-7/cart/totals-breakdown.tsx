"use client"

import type { FulfilmentMode } from "@/lib/mock-data/storefront"

import { formatMoneyExact } from "@/lib/storefront/format"
import type { PriceBreakdown } from "@/lib/storefront/types"

/** Shared money breakdown for cart and checkout. */
export function TotalsBreakdown({
  totals,
  mode,
  offer,
}: {
  totals: PriceBreakdown
  mode: FulfilmentMode
  offer?: { code?: string } | null
}) {
  return (
    <dl className="space-y-2 text-[13px]">
      <Row label="Item total" value={formatMoneyExact(totals.subtotal)} />
      {totals.discount > 0 && (
        <Row
          label={`Discount${offer?.code ? ` (${offer.code})` : ""}`}
          value={`−${formatMoneyExact(totals.discount)}`}
          tone="green"
        />
      )}
      <Row label="Taxes (VAT)" value={formatMoneyExact(totals.tax)} />
      {mode === "delivery" && (
        <Row
          label="Delivery fee"
          value={
            totals.freeDelivery ? "Free" : formatMoneyExact(totals.deliveryFee)
          }
          tone={totals.freeDelivery ? "green" : undefined}
        />
      )}
      <div className="my-1 border-t border-dashed border-[var(--store-divider)]" />
      <div className="flex items-center justify-between">
        <dt className="text-[15px] font-extrabold text-[var(--store-ink)]">
          Total
        </dt>
        <dd className="text-[16px] font-extrabold text-[var(--store-ink)] tabular-nums">
          {formatMoneyExact(totals.total)}
        </dd>
      </div>
    </dl>
  )
}

function Row({
  label,
  value,
  tone,
}: {
  label: string
  value: string
  tone?: "green"
}) {
  return (
    <div className="flex items-center justify-between">
      <dt className="text-[var(--store-muted)]">{label}</dt>
      <dd
        className={
          tone === "green"
            ? "font-semibold text-[#1f7a4d] tabular-nums"
            : "font-semibold text-[var(--store-ink)] tabular-nums"
        }
      >
        {value}
      </dd>
    </div>
  )
}
