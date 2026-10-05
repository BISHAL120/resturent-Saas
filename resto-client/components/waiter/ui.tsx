"use client"

import * as React from "react"

import { cn } from "@/lib/utils"

/**
 * Shared Swiggy-flavoured primitives for the waiter area.
 * Colors come from the `.waiter-scope` tokens in globals.css.
 */

/** Swiggy filter chip — 32pt tall, 8pt radius, active filled orange. */
export function chipClasses(active: boolean, className?: string) {
  return cn(
    "inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg border px-3 text-[12px] font-semibold transition-colors",
    active
      ? "border-[#fc8019] bg-[#fc8019] text-white"
      : "border-[var(--waiter-divider)] bg-card text-[var(--waiter-muted)] hover:border-[var(--waiter-muted)] hover:text-[var(--waiter-ink)]",
    className,
  )
}

export function ChipButton({
  active,
  onClick,
  className,
  children,
  ...rest
}: React.ComponentProps<"button"> & { active: boolean }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={chipClasses(active, className)}
      {...rest}
    >
      {children}
    </button>
  )
}

/** Orange→red gradient initials avatar (Swiggy profile treatment). */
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
        className,
      )}
    >
      {initials || "?"}
    </div>
  )
}

/** FSSAI-style veg / non-veg mark. */
export function DietMark({ diet }: { diet: "veg" | "nonveg" }) {
  const veg = diet === "veg"
  return (
    <span
      role="img"
      aria-label={veg ? "Vegetarian" : "Non-vegetarian"}
      title={veg ? "Vegetarian" : "Non-vegetarian"}
      className={cn(
        "grid size-3.5 shrink-0 place-items-center rounded-[3px] border-[1.5px]",
        veg ? "border-[#48c479]" : "border-[#e84a4a]",
      )}
    >
      {veg ? (
        <span className="size-1.5 rounded-full bg-[#48c479]" />
      ) : (
        <span className="size-0 border-x-4 border-b-[6px] border-x-transparent border-b-[#e84a4a]" />
      )}
    </span>
  )
}

/** Green rating chip (star + score), Swiggy's most-scanned element. */
export function RatingChip({ score, className }: { score: number; className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-0.5 rounded-md bg-[#48c479] px-1.5 py-0.5 text-[10px] font-bold text-white",
        className,
      )}
    >
      <svg viewBox="0 0 20 20" className="size-2.5 fill-current" aria-hidden>
        <path d="M10 1.5l2.6 5.3 5.9.9-4.2 4.1 1 5.8L10 14.9l-5.3 2.7 1-5.8L1.5 7.7l5.9-.9z" />
      </svg>
      {score.toFixed(1)}
    </span>
  )
}

/** Uppercase tracked label for Swiggy-style CTAs. */
export const CTA_TEXT = "text-[12px] font-bold tracking-[0.08em] uppercase"

/**
 * Dish photo with a graceful gradient-tile fallback — remote images may
 * fail offline, and the initials tile keeps the row intact.
 */
export function DishThumb({
  src,
  alt,
  size = 44,
  className,
}: {
  src?: string | null
  alt: string
  size?: number
  className?: string
}) {
  const [failed, setFailed] = React.useState(false)
  const showImage = !!src && !failed

  return (
    <div
      style={{ width: size, height: size }}
      className={cn(
        "relative shrink-0 overflow-hidden rounded-xl bg-muted",
        className,
      )}
    >
      {showImage ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={src}
          alt=""
          loading="lazy"
          onError={() => setFailed(true)}
          className="size-full object-cover"
        />
      ) : (
        <div
          aria-hidden
          className="grid size-full place-items-center bg-gradient-to-br from-[#fc8019]/25 to-[#d7385e]/20 text-[11px] font-extrabold text-[#e06d0c]"
        >
          {alt.slice(0, 2).toUpperCase()}
        </div>
      )}
    </div>
  )
}
