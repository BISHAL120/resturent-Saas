"use client"

/**
 * Global customize sheet — one bottom sheet mounted by the shell; every
 * product card / dish row opens it via `useItemSheet().openItem(item)`.
 */
import * as React from "react"
import { X } from "lucide-react"
import { toast } from "sonner"

import { Button } from "@/components/ui/button"
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet"
import type { StorefrontMenuItem } from "@/lib/mock-data/storefront"
import { formatMoney } from "@/lib/storefront/format"
import { unitPriceFor } from "@/lib/storefront/pricing"
import { addItemToCart } from "@/lib/storefront/state"

import { DietDot, DishImage, RatingBadge } from "../common/ui"
import {
  defaultOptionsValue,
  OptionsForm,
  type OptionsValue,
} from "./options-form"

type ItemSheetContextValue = {
  openItem: (item: StorefrontMenuItem) => void
}

const ItemSheetContext = React.createContext<ItemSheetContextValue | null>(null)

/** Radix keeps content mounted during the exit transition (~200ms). */
const EXIT_MS = 300

export function ItemSheetProvider({ children }: { children: React.ReactNode }) {
  const [open, setOpen] = React.useState(false)
  const [item, setItem] = React.useState<StorefrontMenuItem | null>(null)
  const [value, setValue] = React.useState<OptionsValue | null>(null)
  const closeTimer = React.useRef<number | null>(null)

  const clearCloseTimer = React.useCallback(() => {
    if (closeTimer.current !== null) {
      window.clearTimeout(closeTimer.current)
      closeTimer.current = null
    }
  }, [])

  React.useEffect(() => clearCloseTimer, [clearCloseTimer])

  const openItem = React.useCallback(
    (next: StorefrontMenuItem) => {
      clearCloseTimer()
      setItem(next)
      setValue(defaultOptionsValue(next))
      setOpen(true)
    },
    [clearCloseTimer]
  )

  // Keep the payload mounted through the exit animation so the sheet never
  // slides out blank; clear it once Radix has finished unmounting.
  const handleOpenChange = React.useCallback(
    (next: boolean) => {
      setOpen(next)
      clearCloseTimer()
      if (next) return
      closeTimer.current = window.setTimeout(() => {
        setItem(null)
        setValue(null)
        closeTimer.current = null
      }, EXIT_MS)
    },
    [clearCloseTimer]
  )

  const unitPrice = item
    ? unitPriceFor(item, value?.variantId, value?.addonIds ?? [])
    : 0
  const total = unitPrice * (value?.quantity ?? 1)

  function add() {
    if (!item || !value) return
    if (item.soldOut) {
      toast.error("This dish is sold out")
      return
    }
    addItemToCart(item, {
      variantId: value.variantId,
      addonIds: value.addonIds,
      quantity: value.quantity,
      notes: value.notes,
    })
    toast.success("✓ Added to cart", { id: "store8-cart" })
    handleOpenChange(false)
  }

  const contextValue = React.useMemo(() => ({ openItem }), [openItem])

  return (
    <ItemSheetContext.Provider value={contextValue}>
      {children}
      <Sheet open={open} onOpenChange={handleOpenChange}>
        <SheetContent
          side="bottom"
          showCloseButton={false}
          onOpenAutoFocus={(event) => event.preventDefault()}
          className="store8-scope flex max-h-[90dvh] flex-col gap-0 rounded-t-[24px] border-t-0 p-0 pb-[env(safe-area-inset-bottom)]"
        >
          {item && value && (
            <>
              <div className="relative border-b border-[var(--store8-border-soft)] px-5 pt-5 pb-4">
                <div className="flex items-start gap-3.5 pr-10">
                  <DishImage
                    src={item.imageUrl}
                    alt={item.name}
                    className="h-[72px] w-[72px]"
                    sizes="72px"
                    rounded="rounded-[14px]"
                  />
                  <div className="min-w-0 flex-1">
                    <SheetTitle className="text-[17px] leading-[22px] font-bold text-[var(--foreground)]">
                      {item.name}
                    </SheetTitle>
                    <div className="mt-1.5 flex flex-wrap items-center gap-2.5">
                      <span className="inline-flex items-center gap-1">
                        <DietDot diet={item.diet} />
                      </span>
                      <RatingBadge score={item.rating} />
                      <span className="text-[12px] text-[var(--store8-text-muted)]">
                        {item.prepMinutes} min
                      </span>
                      {item.soldOut && (
                        <span className="text-[12px] font-medium text-[var(--store8-danger)]">
                          Sold out
                        </span>
                      )}
                    </div>
                    {item.description && (
                      <p className="mt-2 line-clamp-2 text-[13px] leading-[18px] text-[var(--store8-text-secondary)]">
                        {item.description}
                      </p>
                    )}
                  </div>
                </div>
                <button
                  type="button"
                  aria-label="Close"
                  onClick={() => handleOpenChange(false)}
                  className="absolute top-4 right-4 grid size-9 place-items-center rounded-full bg-[var(--store8-surface)] text-[var(--store8-text-secondary)]"
                >
                  <X className="size-4" aria-hidden />
                </button>
              </div>

              <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4">
                <OptionsForm
                  item={item}
                  value={value}
                  onChange={(update) =>
                    setValue((prev) =>
                      update(prev ?? defaultOptionsValue(item))
                    )
                  }
                />
              </div>

              <div className="border-t border-[var(--store8-border-soft)] px-5 py-4">
                <Button
                  className="h-12 w-full rounded-[12px] text-[15px] font-semibold"
                  disabled={item.soldOut}
                  onClick={add}
                >
                  {item.soldOut ? (
                    "Sold Out"
                  ) : (
                    <>
                      Add to Cart
                      <span className="mx-0.5 opacity-70" aria-hidden>
                        ·
                      </span>
                      {formatMoney(total)}
                    </>
                  )}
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
