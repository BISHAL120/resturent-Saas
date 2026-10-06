"use client"

import * as React from "react"
import { Copy } from "lucide-react"
import { QRCodeSVG } from "qrcode.react"
import { toast } from "sonner"

import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"

/**
 * Demo table QR — shows the link a printed QR would carry. Scanning it
 * sets the table context on any storefront route (`?table=12`).
 */
export function QrDialog({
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
      ? `${window.location.origin}/store-7?table=${encodeURIComponent(cleaned)}`
      : ""

  async function copy() {
    if (!url) return
    try {
      await navigator.clipboard.writeText(url)
      toast.success("Table link copied")
    } catch {
      toast.error("Couldn't copy the link")
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="store-scope w-[min(92vw,26rem)] rounded-3xl">
        <DialogHeader>
          <DialogTitle className="text-[18px] font-extrabold tracking-tight">
            Table QR
          </DialogTitle>
          <DialogDescription className="text-[12px]">
            Print one per table. Scanning opens the storefront with the table
            attached — orders, calls and the bill stay linked.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <label className="block text-[12px] font-bold text-[var(--store-ink)]">
            Table number
            <input
              value={table}
              onChange={(e) => setTable(e.target.value)}
              inputMode="numeric"
              className="mt-1 block h-11 w-full rounded-xl border border-[var(--store-divider)] bg-[var(--store-surface)] px-3.5 text-base outline-none focus-visible:ring-2 focus-visible:ring-[#fc8019]"
            />
          </label>

          <div className="flex flex-col items-center gap-3 rounded-2xl border border-dashed border-[var(--store-divider)] p-4">
            {url ? (
              <QRCodeSVG
                value={url}
                size={168}
                bgColor="transparent"
                fgColor="currentColor"
                className="text-[var(--store-ink)]"
              />
            ) : (
              <div className="grid size-[168px] place-items-center text-[12px] text-[var(--store-muted)]">
                Enter a table number
              </div>
            )}
            <p className="max-w-full truncate font-mono text-[11px] text-[var(--store-muted)]">
              {url || "—"}
            </p>
          </div>

          <Button
            variant="outline"
            className="h-11 w-full rounded-xl text-[12px] font-extrabold tracking-[0.08em] uppercase"
            onClick={copy}
            disabled={!url}
          >
            <Copy className="size-4" aria-hidden />
            Copy table link
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}
