"use client"

/**
 * Store-7 shared primitives — Swiggy-flavoured building blocks used across
 * every storefront surface. Colors come from the `.store-scope` tokens.
 */
import * as React from "react"
import Image from "next/image"
import Link from "next/link"
import { ChevronRight, Minus, Plus, Star } from "lucide-react"

import { cn } from "@/lib/utils"

import { formatMoney } from "@/lib/storefront/format"

/** White card with the soft floating lift used across the storefront. */
export const STORE_CARD =
  "rounded-2xl border border-[var(--store-divider)] bg-card shadow-[0_1px_2px_rgba(2,6,12,0.04),0_10px_28px_-18px_rgba(2,6,12,0.22)]"

export const CTA_TEXT = "text-[12px] font-extrabold tracking-[0.08em] uppercase"

export function ChipButton({
  active,
  className,
  children,
  ...props
}: React.ComponentProps<"button"> & { active: boolean }) {
  return (
    <button
      type="button"
      aria-pressed={active}
      className={cn(
        "inline-flex h-10 shrink-0 items-center gap-1.5 rounded-full border px-3.5 text-[12px] font-semibold transition-colors",
        active
          ? "border-[#fc8019] bg-[#fff1e6] text-[#c2410c]"
          : "border-[var(--store-divider)] bg-card text-[var(--store-muted)] hover:border-[#fc8019]/50 hover:text-[var(--store-ink)]",
        className
      )}
      {...props}
    >
      {children}
    </button>
  )
}

export function SectionHeader({
  title,
  href,
  actionLabel = "View all",
  className,
}: {
  title: React.ReactNode
  href?: string
  actionLabel?: string
  className?: string
}) {
  return (
    <div className={cn("flex items-end justify-between gap-3", className)}>
      <h2 className="text-[17px] font-extrabold tracking-tight text-[var(--store-ink)]">
        {title}
      </h2>
      {href && (
        <Link
          href={href}
          className="inline-flex shrink-0 items-center gap-0.5 text-[12px] font-bold text-[#fc8019]"
        >
          {actionLabel}
          <ChevronRight className="size-3.5" aria-hidden />
        </Link>
      )}
    </div>
  )
}

/** Dish photo with a graceful gradient-tile fallback when the image fails. */
export function DishThumb({
  src,
  alt,
  size = 64,
  rounded = "rounded-xl",
  fluid = false,
  className,
}: {
  src?: string | null
  alt: string
  size?: number
  rounded?: string
  fluid?: boolean
  className?: string
}) {
  const [failed, setFailed] = React.useState(false)
  const showImage = !!src && !failed

  return (
    <div
      style={fluid ? undefined : { width: size, height: size }}
      className={cn(
        "relative shrink-0 overflow-hidden bg-[var(--store-surface)]",
        fluid && "h-full w-full",
        rounded,
        className
      )}
    >
      {showImage ? (
        <Image
          src={src}
          alt=""
          fill
          sizes={fluid ? "(max-width: 768px) 50vw, 220px" : `${size}px`}
          onError={() => setFailed(true)}
          className="object-cover"
        />
      ) : (
        <div
          aria-hidden
          className={cn(
            "grid size-full place-items-center bg-gradient-to-br from-[#fc8019]/20 to-[#d7385e]/15 font-extrabold text-[#e06d0c]",
            size >= 80 ? "text-[18px]" : "text-[11px]"
          )}
        >
          {alt.slice(0, 2).toUpperCase()}
        </div>
      )}
    </div>
  )
}

/** Orange→red gradient initials avatar. */
export function InitialAvatar({
  name,
  size = 36,
  className,
}: {
  name: string
  size?: number
  className?: string
}) {
  const initials = name
    .split(/\s+/)
    .map((part) => part[0])
    .filter(Boolean)
    .slice(0, 2)
    .join("")
    .toUpperCase()

  return (
    <div
      aria-hidden
      style={{ width: size, height: size }}
      className={cn(
        "grid shrink-0 place-items-center rounded-full bg-gradient-to-br from-[#fc8019] to-[#d7385e] font-bold text-white",
        size >= 36 ? "text-[12px]" : "text-[10px]",
        className
      )}
    >
      {initials || "?"}
    </div>
  )
}

/** FSSAI-style veg / non-veg mark (never color-only — has a label). */
export function DietMark({
  diet,
  withLabel = false,
}: {
  diet: "veg" | "nonveg"
  withLabel?: boolean
}) {
  const veg = diet === "veg"
  return (
    <span className="inline-flex items-center gap-1">
      <span
        role="img"
        aria-label={veg ? "Vegetarian" : "Non-vegetarian"}
        className={cn(
          "grid size-4 shrink-0 place-items-center rounded-[4px] border-[1.5px]",
          veg ? "border-[#48c479]" : "border-[#e84a4a]"
        )}
      >
        {veg ? (
          <span className="size-1.5 rounded-full bg-[#48c479]" />
        ) : (
          <span className="size-0 border-x-[5px] border-b-[8px] border-x-transparent border-b-[#e84a4a]" />
        )}
      </span>
      {withLabel && (
        <span className="text-[10px] font-semibold text-[var(--store-muted)]">
          {veg ? "Veg" : "Non-veg"}
        </span>
      )}
    </span>
  )
}

/** Green rating chip with a filled star. */
export function RatingChip({
  score,
  count,
  className,
}: {
  score: number
  count?: number
  className?: string
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-0.5 rounded-md bg-[#48c479] px-1.5 py-0.5 text-[10px] font-bold text-white",
        className
      )}
    >
      <Star className="size-2.5 fill-current" aria-hidden />
      {score.toFixed(1)}
      {count != null && (
        <span className="font-semibold opacity-85">({count})</span>
      )}
    </span>
  )
}

export function PriceTag({
  price,
  discountPrice,
  size = "md",
  className,
}: {
  price: number
  discountPrice?: number
  size?: "sm" | "md"
  className?: string
}) {
  const hasDiscount = discountPrice != null && discountPrice < price
  return (
    <span className={cn("inline-flex items-baseline gap-1.5", className)}>
      <span
        className={cn(
          "font-bold text-[var(--store-ink)] tabular-nums",
          size === "sm" ? "text-[13px]" : "text-[14px]"
        )}
      >
        {formatMoney(hasDiscount ? discountPrice : price)}
      </span>
      {hasDiscount && (
        <span className="text-[11px] text-[var(--store-muted)] tabular-nums line-through">
          {formatMoney(price)}
        </span>
      )}
    </span>
  )
}

const TAG_META: Record<string, { label: string; cls: string }> = {
  bestseller: { label: "Bestseller", cls: "bg-[#fff1e6] text-[#b45309]" },
  popular: { label: "Popular", cls: "bg-[#eaf7f0] text-[#1f7a4d]" },
  new: { label: "New", cls: "bg-[#e8f1fd] text-[#1d4ed8]" },
  chef: { label: "Chef's pick", cls: "bg-[#f3e8ff] text-[#7c3aed]" },
  soldout: { label: "Sold out", cls: "bg-muted text-[var(--store-muted)]" },
}

export function ItemTag({ tag }: { tag: string }) {
  const meta = TAG_META[tag]
  if (!meta) return null
  return (
    <span
      className={cn("rounded-full px-2 py-0.5 text-[10px] font-bold", meta.cls)}
    >
      {meta.label}
    </span>
  )
}

/** ADD ↦ stepper control, the Swiggy menu idiom. */
export function QuantityControl({
  quantity,
  onAdd,
  onRemove,
  disabled,
  label = "Add",
  className,
}: {
  quantity: number
  onAdd: () => void
  onRemove: () => void
  disabled?: boolean
  label?: string
  className?: string
}) {
  if (quantity <= 0) {
    return (
      <button
        type="button"
        disabled={disabled}
        onClick={onAdd}
        className={cn(
          "h-9 min-w-[76px] rounded-lg border border-[#48c479] bg-card text-[12px] font-extrabold tracking-[0.08em] text-[#48c479] uppercase transition-colors hover:bg-[#48c479]/10 disabled:opacity-50",
          className
        )}
      >
        {label}
      </button>
    )
  }
  return (
    <div
      className={cn(
        "flex h-9 min-w-[76px] items-center justify-between rounded-lg border border-[#48c479] bg-card px-1",
        className
      )}
    >
      <button
        type="button"
        aria-label="Remove one"
        disabled={disabled}
        onClick={onRemove}
        className="grid size-7 place-items-center rounded-md text-[#48c479] transition-colors hover:bg-[#48c479]/10 disabled:opacity-50"
      >
        <Minus className="size-3.5" />
      </button>
      <span className="text-[12px] font-extrabold text-[#48c479] tabular-nums">
        {quantity}
      </span>
      <button
        type="button"
        aria-label="Add one"
        disabled={disabled}
        onClick={onAdd}
        className="grid size-7 place-items-center rounded-md text-[#48c479] transition-colors hover:bg-[#48c479]/10 disabled:opacity-50"
      >
        <Plus className="size-3.5" />
      </button>
    </div>
  )
}

export function SkeletonBlock({ className }: { className?: string }) {
  return (
    <div
      className={cn(
        "animate-pulse rounded-2xl border border-[var(--store-divider)] bg-card",
        className
      )}
    />
  )
}

/** Horizontal scroll rail used by every home carousel. */
export function Rail({
  children,
  className,
}: {
  children: React.ReactNode
  className?: string
}) {
  return (
    <div
      className={cn(
        "-mx-4 no-scrollbar flex snap-x snap-mandatory gap-3 overflow-x-auto px-4 pb-1",
        className
      )}
    >
      {children}
    </div>
  )
}
