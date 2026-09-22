"use client"

/**
 * SlideOver — right-side detail panel.
 *
 * Thin wrapper over shadcn `Sheet` that:
 *   - Defaults to a 480px width (good for order/table/customer details)
 *   - Locks a consistent title/subtitle/footer slot pattern
 *   - Traps focus, closes on Esc, scrolls inside (per Sheet defaults)
 *
 * Use anywhere we'd previously reach for a modal but want to keep the
 * dashboard context visible (orders, tables, ingredients, recipes,
 * customers, employees).
 */
import * as React from "react"

import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet"

import { cn } from "@/lib/utils"

export function SlideOver({
  open,
  onOpenChange,
  title,
  subtitle,
  children,
  footer,
  width = 480,
  className,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: React.ReactNode
  subtitle?: React.ReactNode
  children?: React.ReactNode
  footer?: React.ReactNode
  /** Override the default 480px width; useful on wide tables. */
  width?: number
  className?: string
}) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="right"
        style={{ width: `min(${width}px, 92vw)` }}
        className={cn(
          "p-0 flex flex-col gap-0 rounded-l-2xl",
          "border-l border-border",
          className,
        )}
      >
        <SheetHeader className="px-5 py-4 border-b border-border">
          <SheetTitle className="text-[15px] font-semibold tracking-tight">
            {title}
          </SheetTitle>
          {subtitle && (
            <SheetDescription className="text-[12px]">
              {subtitle}
            </SheetDescription>
          )}
        </SheetHeader>

        <div className="flex-1 overflow-y-auto px-5 py-4">{children}</div>

        {footer && (
          <SheetFooter className="px-5 py-3 border-t border-border">
            {footer}
          </SheetFooter>
        )}
      </SheetContent>
    </Sheet>
  )
}
