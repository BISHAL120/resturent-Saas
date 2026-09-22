/**
 * Page header — title, subtitle, optional actions slot, mint underline.
 *
 * Used at the top of every dashboard page (not used on Overview, which
 * already has KPIs in the topbar). Kept simple — no card around it.
 */
import * as React from "react"

import { cn } from "@/lib/utils"

export function PageHeader({
  title,
  subtitle,
  actions,
  className,
}: {
  title: string
  subtitle?: string
  actions?: React.ReactNode
  className?: string
}) {
  return (
    <div
      className={cn(
        "flex items-end justify-between gap-4 pb-4 mb-5 border-b border-border",
        className,
      )}
    >
      <div>
        <h2 className="text-[22px] font-semibold tracking-tight">{title}</h2>
        {subtitle && (
          <p className="text-[13px] text-muted-foreground mt-1">{subtitle}</p>
        )}
      </div>
      {actions && <div className="flex items-center gap-2">{actions}</div>}
    </div>
  )
}
