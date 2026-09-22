/**
 * KPI card — small Elera-rounded card with icon tile, label, big numeral,
 * optional delta pill.
 *
 * Tone palette (matches Elera):
 *   - mint (primary) — neutral positive
 *   - rose          — accent / alerts
 *   - sky           — informational
 *   - amber         — warning
 *   - sage          — neutral
 */
import * as React from "react"

import { cn } from "@/lib/utils"

type Tone = "mint" | "rose" | "sky" | "amber" | "sage" | "violet"

const TONE_TILE: Record<Tone, string> = {
  mint: "bg-primary/15 text-primary",
  rose: "bg-rose-200/70 text-rose-700 dark:bg-rose-900/40 dark:text-rose-200",
  sky: "bg-sky-200/70 text-sky-700 dark:bg-sky-900/40 dark:text-sky-200",
  amber:
    "bg-amber-200/70 text-amber-800 dark:bg-amber-900/40 dark:text-amber-200",
  sage:
    "bg-emerald-200/70 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-200",
  violet:
    "bg-violet-200/70 text-violet-700 dark:bg-violet-900/40 dark:text-violet-200",
}

const TONE_DELTA: Record<"up" | "down" | "flat", string> = {
  up: "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-200",
  down:
    "bg-rose-100 text-rose-700 dark:bg-rose-900/40 dark:text-rose-200",
  flat: "bg-muted text-muted-foreground",
}

export function KpiCard({
  label,
  value,
  delta,
  deltaTone = "flat",
  tone = "mint",
  hint,
  icon,
  className,
}: {
  label: string
  value: string | number
  delta?: string
  deltaTone?: "up" | "down" | "flat"
  tone?: Tone
  hint?: string
  icon?: React.ReactNode
  className?: string
}) {
  return (
    <div
      className={cn(
        "rounded-2xl bg-card border border-border p-4 flex flex-col gap-2.5",
        "shadow-[0_1px_2px_rgba(15,23,42,0.04)] dark:shadow-none",
        className,
      )}
    >
      <div className="flex items-center justify-between gap-2">
        <div className="text-[12px] text-muted-foreground font-medium">
          {label}
        </div>
        {icon && (
          <div
            className={cn(
              "size-8 rounded-xl grid place-items-center",
              TONE_TILE[tone],
            )}
            aria-hidden
          >
            {icon}
          </div>
        )}
      </div>
      <div className="flex items-end justify-between gap-2">
        <div className="text-[26px] font-semibold tracking-tight leading-none">
          {value}
        </div>
        {delta && (
          <span
            className={cn(
              "text-[11px] font-medium rounded-full px-2 py-0.5",
              TONE_DELTA[deltaTone],
            )}
          >
            {delta}
          </span>
        )}
      </div>
      {hint && (
        <div className="text-[11px] text-muted-foreground">{hint}</div>
      )}
    </div>
  )
}

export function KpiSkeleton({ className }: { className?: string }) {
  return (
    <div
      className={cn(
        "rounded-2xl bg-card border border-border p-4 flex flex-col gap-2.5",
        className,
      )}
    >
      <div className="h-3 w-24 rounded bg-muted animate-pulse" />
      <div className="h-7 w-20 rounded bg-muted animate-pulse" />
      <div className="h-3 w-32 rounded bg-muted animate-pulse" />
    </div>
  )
}
