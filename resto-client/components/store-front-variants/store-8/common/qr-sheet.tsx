"use client"

import * as React from "react"
import { Copy } from "lucide-react"
import { QRCodeSVG } from "qrcode.react"
import { toast } from "sonner"

import { Button } from "@/components/ui/button"
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet"

/**
 * Demo table QR — shows the link a printed QR would carry. Scanning it
 * sets the table context on any store-8 route (`?table=12`), which also
 * enables the dine-in call-waiter button.
 */
export function QrSheet({
  open,
  onOpenChange,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const [table, setTable] = React.useState("12")
  const cleaned = table
    .trim()
    .replace(/[^0-9a-zA-Z-]/g, "")
    .slice(0, 8)
  const url =
    open && typeof window !== "undefined" && cleaned
      ? `${window.location.origin}/store-8?table=${encodeURIComponent(cleaned)}`
      : ""

  async function copy() {
    if (!url) return
    try {
      await navigator.clipboard.writeText(url)
      toast.success("✓ Table link copied")
    } catch {
      toast.error("Couldn't copy the link")
    }
  }

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="bottom"
        showCloseButton={false}
        className="store8-scope flex max-h-[88dvh] flex-col gap-0 rounded-t-[24px] border-t-0 p-0 pb-[env(safe-area-inset-bottom)]"
      >
        <SheetHeader className="border-b border-[var(--store8-border-soft)] px-5 pt-5 pb-4 text-left">
          <SheetTitle className="text-[18px] leading-6 font-bold text-[var(--foreground)]">
            Table QR
          </SheetTitle>
          <SheetDescription className="text-[13px] text-[var(--store8-text-secondary)]">
            Print one per table — scanning opens the menu with the table
            attached, so orders and calls stay linked.
          </SheetDescription>
        </SheetHeader>

        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-5 py-4">
          <label className="block text-[13px] font-medium text-[var(--foreground)]">
            Table number
            <input
              value={table}
              onChange={(e) => setTable(e.target.value)}
              inputMode="numeric"
              className="mt-1 block h-12 w-full rounded-[12px] bg-[var(--store8-surface)] px-3.5 text-base outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand)]"
            />
          </label>

          <div className="flex flex-col items-center gap-3 rounded-[16px] bg-[var(--store8-surface)] p-5">
            {url ? (
              <QRCodeSVG
                value={url}
                size={190}
                bgColor="transparent"
                fgColor="#181818"
              />
            ) : (
              <div className="grid size-[190px] place-items-center text-[13px] text-[var(--store8-text-muted)]">
                Enter a table number
              </div>
            )}
            <p className="max-w-full truncate font-mono text-[11px] text-[var(--store8-text-muted)]">
              {url || "—"}
            </p>
          </div>
        </div>

        <div className="border-t border-[var(--store8-border-soft)] px-5 py-4">
          <Button
            variant="outline"
            className="h-12 w-full rounded-[12px] text-[15px] font-semibold"
            onClick={copy}
            disabled={!url}
          >
            <Copy className="size-4" aria-hidden />
            Copy table link
          </Button>
        </div>
      </SheetContent>
    </Sheet>
  )
}
