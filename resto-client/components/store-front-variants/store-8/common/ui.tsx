"use client"

/**
 * Store-8 shared primitives — premium mobile storefront kit.
 *
 * Design rules (spec): white surfaces, platform-controlled neutrals,
 * tenant brand only for primary actions/active states, explicit radius
 * scale (cards 16px, buttons 12px, sheets 24px), very subtle shadows.
 */
import * as React from "react"
import Image from "next/image"
import Link from "next/link"
import { ChevronRight, Flame, Minus, Plus, Star } from "lucide-react"

import { formatMoney } from "@/lib/storefront/format"
import { cn } from "@/lib/utils"

/** Floating elements — cart bar, call-waiter FAB. */
export const FLOAT_SHADOW = "shadow-[0_4px_16px_rgba(0,0,0,0.10)]"
/** Bottom navigation. */
export const NAV_SHADOW = "shadow-[0_-4px_20px_rgba(0,0,0,0.06)]"

export function SectionHeader({
  title,
  href,
  actionLabel = "See All",
  className,
}: {
  title: React.ReactNode
  href?: string
  actionLabel?: string
  className?: string
}) {
  return (
    <div className={cn("flex items-center justify-between gap-3", className)}>
      <h2 className="text-[18px] leading-6 font-bold text-[var(--foreground)]">
        {title}
      </h2>
      {href && (
        <Link
          href={href}
          className="inline-flex shrink-0 items-center text-[13px] font-semibold text-[var(--brand)]"
        >
          {actionLabel}
          <ChevronRight className="size-4" aria-hidden />
        </Link>
      )}
    </div>
  )
}

export function ChipButton({
  active,
  className,
  children,
  ...props
}: React.ComponentProps<"button"> & { active?: boolean }) {
  return (
    <button
      type="button"
      aria-pressed={active}
      className={cn(
        "inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full border px-3.5 text-[13px] font-medium transition-colors",
        active
          ? "border-transparent bg-[var(--brand)] text-[var(--primary-foreground)]"
          : "border-[var(--border)] bg-card text-[var(--store8-text-secondary)] hover:border-[var(--store8-text-muted)]",
        className
      )}
      {...props}
    >
      {children}
    </button>
  )
}

/**
 * Food photo with a soft skeleton while loading and a neutral fallback
 * when the restaurant has no image. Always `object-cover`.
 */
export function DishImage({
  src,
  alt,
  className,
  sizes = "(max-width: 768px) 50vw, 240px",
  rounded = "rounded-[14px]",
  priority = false,
}: {
  src?: string | null
  alt: string
  className?: string
  sizes?: string
  rounded?: string
  priority?: boolean
}) {
  const [loaded, setLoaded] = React.useState(false)
  const [failed, setFailed] = React.useState(false)
  const showImage = !!src && !failed

  // A changed src is a different image — reset both states so a previous
  // failure doesn't stick and the skeleton shows again.
  const [trackedSrc, setTrackedSrc] = React.useState(src)
  if (trackedSrc !== src) {
    setTrackedSrc(src)
    setLoaded(false)
    setFailed(false)
  }

  return (
    <div
      className={cn(
        "relative shrink-0 overflow-hidden bg-[var(--store8-surface-deep)]",
        rounded,
        className
      )}
    >
      {showImage && (
        <Image
          src={src}
          alt=""
          fill
          sizes={sizes}
          priority={priority}
          onLoad={() => setLoaded(true)}
          onError={() => setFailed(true)}
          className={cn(
            "object-cover transition-opacity duration-200",
            loaded ? "opacity-100" : "opacity-0"
          )}
        />
      )}
      {showImage && !loaded && (
        <span
          className="absolute inset-0 animate-pulse bg-[var(--store8-surface-deep)]"
          aria-hidden
        />
      )}
      {!showImage && (
        <span
          aria-hidden
          className="grid size-full place-items-center text-[13px] font-semibold text-[var(--store8-text-muted)]"
        >
          {alt.slice(0, 2).toUpperCase()}
        </span>
      )}
    </div>
  )
}

export function Price({
  price,
  discountPrice,
  size = "md",
  className,
}: {
  price: number
  discountPrice?: number
  size?: "sm" | "md" | "lg"
  className?: string
}) {
  const hasDiscount = discountPrice != null && discountPrice < price
  return (
    <span className={cn("inline-flex items-baseline gap-1.5", className)}>
      <span
        className={cn(
          "font-bold text-[var(--foreground)] tabular-nums",
          size === "sm"
            ? "text-[14px]"
            : size === "lg"
              ? "text-[18px]"
              : "text-[15px]"
        )}
      >
        {formatMoney(hasDiscount ? discountPrice : price)}
      </span>
      {hasDiscount && (
        <span className="text-[13px] text-[var(--store8-text-muted)] tabular-nums line-through">
          {formatMoney(price)}
        </span>
      )}
    </span>
  )
}

export function RatingBadge({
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
        "inline-flex items-center gap-1 text-[12px] font-semibold text-[var(--foreground)]",
        className
      )}
    >
      <Star
        className="size-3.5 fill-[var(--foreground)] text-[var(--foreground)]"
        aria-hidden
      />
      {score.toFixed(1)}
      {count != null && (
        <span className="font-normal text-[var(--store8-text-muted)]">
          ({count})
        </span>
      )}
    </span>
  )
}

/** Subtle best-seller / popularity pill (11px, 600). */
export function PopularPill({
  label = "Popular",
  className,
}: {
  label?: string
  className?: string
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full bg-[var(--store8-surface)] px-2 py-0.5 text-[11px] font-semibold text-[var(--store8-text-secondary)]",
        className
      )}
    >
      <Flame className="size-3 text-[var(--brand)]" aria-hidden />
      {label}
    </span>
  )
}

/** Minimal dietary mark (never color-only — has an accessible label). */
export function DietDot({ diet }: { diet: "veg" | "nonveg" }) {
  const veg = diet === "veg"
  return (
    <span
      role="img"
      aria-label={veg ? "Vegetarian" : "Non-vegetarian"}
      className={cn(
        "grid size-3.5 shrink-0 place-items-center rounded-[3px] border-[1.5px]",
        veg ? "border-[var(--store8-success)]" : "border-[var(--store8-danger)]"
      )}
    >
      {veg ? (
        <span className="size-1.5 rounded-full bg-[var(--store8-success)]" />
      ) : (
        <span className="size-0 border-x-[5px] border-b-[8px] border-x-transparent border-b-[var(--store8-danger)]" />
      )}
    </span>
  )
}

/** 36px round brand add button (spec §14) with a ≥44px hit area. */
export function AddButton({
  onClick,
  disabled,
  label = "Add",
  className,
}: {
  onClick: () => void
  disabled?: boolean
  label?: string
  className?: string
}) {
  return (
    <button
      type="button"
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
      className={cn(
        "relative grid size-9 place-items-center rounded-full bg-[var(--brand)] text-[var(--primary-foreground)] transition-transform before:absolute before:-inset-[5px] before:content-[''] active:scale-[0.95] disabled:opacity-40",
        className
      )}
    >
      <Plus className="size-4.5" aria-hidden />
    </button>
  )
}

/** Compact quantity stepper in brand color. */
export function Stepper({
  quantity,
  onAdd,
  onRemove,
  disabled,
  className,
}: {
  quantity: number
  onAdd: () => void
  onRemove: () => void
  disabled?: boolean
  className?: string
}) {
  return (
    <div
      className={cn(
        "inline-flex h-9 items-center gap-1 rounded-full bg-[var(--brand)] text-[var(--primary-foreground)]",
        className
      )}
    >
      <button
        type="button"
        aria-label="Remove one"
        disabled={disabled}
        onClick={onRemove}
        className="grid size-9 place-items-center rounded-full transition-transform active:scale-[0.95] disabled:opacity-40"
      >
        <Minus className="size-4" aria-hidden />
      </button>
      <span className="min-w-5 text-center text-[14px] font-bold tabular-nums">
        {quantity}
      </span>
      <button
        type="button"
        aria-label="Add one"
        disabled={disabled}
        onClick={onAdd}
        className="grid size-9 place-items-center rounded-full transition-transform active:scale-[0.95] disabled:opacity-40"
      >
        <Plus className="size-4" aria-hidden />
      </button>
    </div>
  )
}

export function Skeleton({ className }: { className?: string }) {
  return (
    <div
      className={cn(
        "animate-pulse rounded-[14px] bg-[var(--store8-surface-deep)]",
        className
      )}
    />
  )
}

/** Spec §28 — icon, short message, one action. */
export function EmptyState({
  icon,
  title,
  description,
  action,
  className,
}: {
  icon?: React.ReactNode
  title: string
  description?: string
  action?: React.ReactNode
  className?: string
}) {
  return (
    <div
      className={cn(
        "flex flex-col items-center gap-2 px-6 py-14 text-center",
        className
      )}
    >
      {icon && (
        <span className="mb-1 grid size-14 place-items-center rounded-full bg-[var(--store8-surface)] text-[var(--store8-text-muted)]">
          {icon}
        </span>
      )}
      <p className="text-[16px] font-semibold text-[var(--foreground)]">
        {title}
      </p>
      {description && (
        <p className="max-w-xs text-[13px] leading-[18px] text-[var(--store8-text-secondary)]">
          {description}
        </p>
      )}
      {action && <div className="mt-3">{action}</div>}
    </div>
  )
}
