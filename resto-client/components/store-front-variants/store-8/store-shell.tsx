"use client"

/**
 * Store-8 shell — the premium mobile chrome: scoped theme with the
 * tenant's brand color (set on :root by the layout so portals inherit
 * it), bottom navigation, sticky cart bar and the dine-in call-waiter
 * button. Every /store-8 route renders inside it.
 */
import * as React from "react"
import { useSearchParams } from "next/navigation"
import { toast } from "sonner"

import { cn } from "@/lib/utils"
import {
  ensureVisitorId,
  setTableLabel,
  useTableContext,
} from "@/lib/storefront/state"

import { BottomNav } from "./common/bottom-nav"
import { CallWaiter } from "./common/call-waiter"
import { StickyCartBar } from "./common/sticky-cart-bar"
import { ItemSheetProvider } from "./dish/item-sheet"

export function Store8Shell({
  fontClassName,
  children,
}: {
  fontClassName?: string
  children: React.ReactNode
}) {
  const rootRef = React.useRef<HTMLDivElement>(null)

  React.useEffect(() => {
    ensureVisitorId()
  }, [])

  // Mirror the Inter variable onto <html> so portaled sheets and dialogs
  // (rendered outside this subtree) inherit the font too. The brand tokens
  // are server-rendered on :root by the layout instead — an element's own
  // declaration would beat inheritance for portaled content.
  React.useEffect(() => {
    const root = document.documentElement
    const source = rootRef.current
    if (!source) return

    const applyFont = () => {
      const fontVar = getComputedStyle(source)
        .getPropertyValue("--font-inter")
        .trim()
      if (fontVar) root.style.setProperty("--font-inter", fontVar)
    }
    applyFont()
    // The font stylesheet may land after hydration in dev — re-read once
    // fonts are ready so portals still get the variable.
    document.fonts?.ready?.then(applyFont).catch(() => {})

    return () => {
      root.style.removeProperty("--font-inter")
    }
  }, [])

  return (
    <ItemSheetProvider>
      <div
        ref={rootRef}
        className={cn(
          "store8-scope min-h-[100dvh] bg-background text-foreground",
          fontClassName
        )}
      >
        <main className="mx-auto w-full max-w-[1280px] px-4 pt-0 pb-[calc(9rem+env(safe-area-inset-bottom))] sm:px-6 lg:px-8">
          {children}
        </main>
        <StickyCartBar />
        <CallWaiter />
        <BottomNav />
        <React.Suspense fallback={null}>
          <TableBootstrap />
        </React.Suspense>
      </div>
    </ItemSheetProvider>
  )
}

/** Reads `?table=` on any store-8 URL and remembers the table context. */
function TableBootstrap() {
  const searchParams = useSearchParams()
  const tableParam = searchParams.get("table")
  const table = useTableContext()
  const currentLabel = table.tableLabel

  React.useEffect(() => {
    if (!tableParam) return
    const cleaned = tableParam
      .trim()
      .replace(/[^0-9a-zA-Z-]/g, "")
      .slice(0, 8)
    if (!cleaned) return
    const label = `Table ${cleaned}`
    if (currentLabel === label) return
    setTableLabel(label)
    toast.success(`Dine-in · ${label}`, { id: "storefront-table" })
  }, [tableParam, currentLabel])

  return null
}
