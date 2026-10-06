"use client"

import * as React from "react"
import { Copy, Share2 } from "lucide-react"
import { toast } from "sonner"

import { Button } from "@/components/ui/button"
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet"

/** Share sheet for a dish — native share when available, copy otherwise. */
export function ShareSheet({
  open,
  onOpenChange,
  title,
  path,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  path: string
}) {
  const url =
    open && typeof window !== "undefined"
      ? `${window.location.origin}${path}`
      : path

  async function copy() {
    try {
      await navigator.clipboard.writeText(url)
      toast.success("✓ Link copied")
      onOpenChange(false)
    } catch {
      toast.error("Couldn't copy the link")
    }
  }

  async function nativeShare() {
    try {
      await navigator.share({ title, url })
      onOpenChange(false)
    } catch {
      // User cancelled or share unavailable.
    }
  }

  const canNativeShare =
    typeof navigator !== "undefined" && typeof navigator.share === "function"

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="bottom"
        showCloseButton={false}
        className="store8-scope flex flex-col gap-0 rounded-t-[24px] border-t-0 p-0 pb-[env(safe-area-inset-bottom)]"
      >
        <SheetHeader className="border-b border-[var(--store8-border-soft)] px-5 pt-5 pb-4 text-left">
          <SheetTitle className="text-[18px] leading-6 font-bold text-[var(--foreground)]">
            Share
          </SheetTitle>
        </SheetHeader>
        <div className="space-y-2.5 px-5 py-4">
          {canNativeShare && (
            <Button
              className="h-12 w-full rounded-[12px] text-[15px] font-semibold"
              onClick={nativeShare}
            >
              <Share2 className="size-4" aria-hidden />
              Share
            </Button>
          )}
          <Button
            variant={canNativeShare ? "outline" : "default"}
            className="h-12 w-full rounded-[12px] text-[15px] font-semibold"
            onClick={copy}
          >
            <Copy className="size-4" aria-hidden />
            Copy link
          </Button>
          <p className="truncate pt-1 text-center font-mono text-[11px] text-[var(--store8-text-muted)]">
            {url}
          </p>
        </div>
      </SheetContent>
    </Sheet>
  )
}
