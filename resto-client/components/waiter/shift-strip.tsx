import * as React from "react"
import { BellRing, ChefHat, ClipboardList, Users } from "lucide-react"

import { cn } from "@/lib/utils"

/**
 * Shift strip — the four numbers a waiter checks at a glance.
 * 2×2 on phones so nothing needs horizontal scrolling.
 */
export function ShiftStrip({
  seated,
  waiting,
  ready,
  requests,
}: {
  seated: number
  waiting: number
  ready: number
  requests: number
}) {
  const stats: Array<{
    label: string
    value: number
    icon: React.ReactNode
    tile: string
  }> = [
    {
      label: "Open tables",
      value: seated,
      icon: <Users className="size-4" />,
      tile: "bg-[#fc8019]/10 text-[#fc8019]",
    },
    {
      label: "Waiting to order",
      value: waiting,
      icon: <ClipboardList className="size-4" />,
      tile: "bg-[#db7c38]/10 text-[#db7c38]",
    },
    {
      label: "Ready to serve",
      value: ready,
      icon: <ChefHat className="size-4" />,
      tile: "bg-[#48c479]/10 text-[#48c479]",
    },
    {
      label: "Guest calls",
      value: requests,
      icon: <BellRing className="size-4" />,
      tile: "bg-[#1a73e8]/10 text-[#1a73e8]",
    },
  ]

  return (
    <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
      {stats.map((stat) => (
        <div
          key={stat.label}
          className="flex items-center gap-3 rounded-2xl border border-[var(--waiter-divider)] bg-card p-3"
        >
          <div
            className={cn(
              "grid size-9 shrink-0 place-items-center rounded-xl",
              stat.tile,
            )}
            aria-hidden
          >
            {stat.icon}
          </div>
          <div className="min-w-0">
            <div className="text-[22px] leading-none font-extrabold tracking-tight tabular-nums text-[var(--waiter-ink)]">
              {stat.value}
            </div>
            <div className="mt-1 truncate text-[11px] text-[var(--waiter-muted)]">
              {stat.label}
            </div>
          </div>
        </div>
      ))}
    </div>
  )
}
