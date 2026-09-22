/**
 * Empty state — centered icon + title + line + optional CTA.
 *
 * Used when data fetches return nothing yet (no orders today, no items,
 * no customers, etc.). Compact version for use inside cards; full
 * version for page-level empty states.
 */
import * as React from "react"

import { cn } from "@/lib/utils"

export function EmptyState({
  icon,
  title,
  description,
  action,
  className,
}: {
  icon?: React.ReactNode
  title: string
  description?: React.ReactNode
  action?: React.ReactNode
  className?: string
}) {
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center text-center py-10 px-6 gap-2",
        className,
      )}
    >
      {icon && (
        <div
          className="size-10 rounded-xl bg-muted grid place-items-center text-muted-foreground mb-1"
          aria-hidden
        >
          {icon}
        </div>
      )}
      <div className="text-[13px] font-medium">{title}</div>
      {description && (
        <div className="text-[12px] text-muted-foreground max-w-xs">
          {description}
        </div>
      )}
      {action && <div className="mt-3">{action}</div>}
    </div>
  )
}
