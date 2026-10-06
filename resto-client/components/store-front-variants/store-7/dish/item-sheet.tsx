"use client"

/**
 * Global item sheet — one bottom sheet mounted by the shell; any dish card
 * across the storefront opens it via `useItemSheet().openItem(item)`.
 * Plan 01: item customization happens in a bottom sheet on mobile.
 */
import * as React from "react"
import { X } from "lucide-react"
import { toast } from "sonner"

import { Button } from "@/components/ui/button"
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet"
import type { StorefrontMenuItem } from "@/lib/mock-data/storefront"

import { DishThumb } from "../common/ui"
import { formatMoney } from "@/lib/storefront/format"
import { addItemToCart } from "@/lib/storefront/state"
import { unitPriceFor } from "@/lib/storefront/pricing"
import {
  defaultCustomizerValue,
  DishCustomizer,
  DishMeta,
  type CustomizerValue,
} from "./dish-customizer"

type ItemSheetContextValue = {
  openItem: (item: StorefrontMenuItem) => void
}

const ItemSheetContext = React.createContext<ItemSheetContextValue | null>(null)

export function ItemSheetProvider({ children }: { children: React.ReactNode }) {
  const [item, setItem] = React.useState<StorefrontMenuItem | null>(null)
  const [value, setValue] = React.useState<CustomizerValue | null>(null)

  const openItem = React.useCallback((next: StorefrontMenuItem) => {
    setItem(next)
    setValue(defaultCustomizerValue(next))
  }, [])

  const close = React.useCallback(() => {
    setItem(null)
    setValue(null)
  }, [])

  const unitPrice = item
    ? unitPriceFor(item, value?.variantId, value?.addonIds ?? [])
    : 0
  const total = unitPrice * (value?.quantity ?? 1)

  function add() {
    if (!item || !value) return
    addItemToCart(item, {
      variantId: value.variantId,
      addonIds: value.addonIds,
      quantity: value.quantity,
      notes: value.notes,
    })
    toast.success(`${item.name} added to cart`)
    close()
  }

  return (
    <ItemSheetContext.Provider value={{ openItem }}>
      {children}
      <Sheet open={!!item} onOpenChange={(open) => !open && close()}>
        <SheetContent
          side="bottom"
          showCloseButton={false}
          className="store-scope flex max-h-[90dvh] flex-col gap-0 rounded-t-3xl border-t-0 p-0 pb-[env(safe-area-inset-bottom)]"
        >
          {item && value && (
            <>
              <div className="relative flex items-start gap-3 border-b border-[var(--store-divider)] px-5 pt-5 pb-4">
                <DishThumb
                  src={item.imageUrl}
                  alt={item.name}
                  size={72}
                  rounded="rounded-2xl"
                />
                <div className="min-w-0 flex-1 pr-8">
                  <SheetTitle className="text-[17px] font-extrabold tracking-tight text-[var(--store-ink)]">
                    {item.name}
                  </SheetTitle>
                  <DishMeta item={item} className="mt-1" />
                </div>
                <button
                  type="button"
                  aria-label="Close"
                  onClick={close}
                  className="absolute top-4 right-4 grid size-8 place-items-center rounded-full border border-[var(--store-divider)] bg-card text-[var(--store-muted)]"
                >
                  <X className="size-4" aria-hidden />
                </button>
              </div>

              <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4">
                <DishCustomizer item={item} value={value} onChange={setValue} />
              </div>

              <div className="border-t border-[var(--store-divider)] px-5 py-4">
                <Button
                  className="h-12 w-full rounded-xl text-[13px] font-extrabold tracking-[0.06em] uppercase"
                  onClick={add}
                >
                  Add {value.quantity} · {formatMoney(total)}
                </Button>
              </div>
            </>
          )}
        </SheetContent>
      </Sheet>
    </ItemSheetContext.Provider>
  )
}

export function useItemSheet(): ItemSheetContextValue {
  const context = React.useContext(ItemSheetContext)
  if (!context) {
    throw new Error("useItemSheet must be used within ItemSheetProvider")
  }
  return context
}
