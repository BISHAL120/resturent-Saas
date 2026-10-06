"use client"

import * as React from "react"
import Link from "next/link"
import { ChevronRight, Star } from "lucide-react"

import type { StorefrontOrder } from "@/lib/mock-data/storefront"
import { cn } from "@/lib/utils"

import { STORE_CARD } from "../common/ui"
import { formatMoney } from "@/lib/storefront/format"
import {
  isOrderActive,
  stageAt,
  stageLabel,
  type LiveStage,
} from "@/lib/storefront/order-status"

const MODE_LABEL: Record<StorefrontOrder["mode"], string> = {
  dine_in: "Dine-in",
  pickup: "Pickup",
  delivery: "Delivery",
}

export function OrderStagePill({
  stage,
  mode,
  className,
}: {
  stage: LiveStage
  mode: StorefrontOrder["mode"]
  className?: string
}) {
  const tone =
    stage === "completed"
      ? "bg-[#eaf7f0] text-[#1f7a4d]"
      : stage === "cancelled"
        ? "bg-[#fdecec] text-[#b91c1c]"
        : "bg-[#fff1e6] text-[#c2410c]"
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold",
        tone,
        className
      )}
    >
      {stage !== "completed" && stage !== "cancelled" && (
        <span
          className="size-1.5 animate-pulse rounded-full bg-current"
          aria-hidden
        />
      )}
      {stageLabel(mode, stage)}
    </span>
  )
}

/** One order card for the current / history lists. */
export function OrderCard({
  order,
  now,
  onRate,
  onReorder,
}: {
  order: StorefrontOrder
  now: number
  onRate: (order: StorefrontOrder) => void
  onReorder?: (order: StorefrontOrder) => void
}) {
  const stage = stageAt(order, now)
  const active = isOrderActive(order, now)
  const itemCount = order.lines.reduce((sum, line) => sum + line.quantity, 0)

  return (
    <div className={STORE_CARD + " overflow-hidden"}>
      <div className="flex items-start justify-between gap-3 border-b border-dashed border-[var(--store-divider)] p-3.5">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span className="font-mono text-[12px] font-bold text-[var(--store-ink)]">
              {order.publicReference}
            </span>
            <span className="rounded-full bg-[var(--store-surface)] px-2 py-0.5 text-[10px] font-semibold text-[var(--store-muted)]">
              {MODE_LABEL[order.mode]}
              {order.tableLabel ? ` · ${order.tableLabel}` : ""}
            </span>
          </div>
          <div className="mt-1 text-[11px] text-[var(--store-muted)]">
            {itemCount} item{itemCount === 1 ? "" : "s"} ·{" "}
            {formatMoney(order.total)}
          </div>
        </div>
        <OrderStagePill stage={stage} mode={order.mode} />
      </div>

      <div className="flex items-center justify-between gap-2 px-3.5 py-2.5">
        <p className="min-w-0 truncate text-[11px] text-[var(--store-muted)]">
          {order.lines
            .map((line) => `${line.quantity}× ${line.name}`)
            .join(", ")}
        </p>
        <div className="flex shrink-0 items-center gap-3">
          {!active && onReorder && (
            <button
              type="button"
              onClick={() => onReorder(order)}
              className="text-[11px] font-bold tracking-[0.08em] text-[#fc8019] uppercase"
            >
              Reorder
            </button>
          )}
          {!active && order.rating == null && stage !== "cancelled" && (
            <button
              type="button"
              onClick={() => onRate(order)}
              className="inline-flex items-center gap-1 text-[11px] font-bold text-[#fc8019]"
            >
              <Star className="size-3.5" aria-hidden />
              Rate
            </button>
          )}
          <Link
            href={`/store-7/orders/${order.id}`}
            className="inline-flex items-center gap-0.5 text-[11px] font-bold text-[#fc8019]"
          >
            {active ? "Track order" : "View"}
            <ChevronRight className="size-3.5" aria-hidden />
          </Link>
        </div>
      </div>
    </div>
  )
}
