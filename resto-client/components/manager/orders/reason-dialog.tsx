"use client"

/** Small reason dialog used for audited manager actions. */
import * as React from "react"

import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"

export function ReasonDialog({
  open,
  onOpenChange,
  title,
  description,
  label = "Reason",
  placeholder,
  confirmLabel = "Confirm",
  pending = false,
  extra,
  onConfirm,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  description?: string
  label?: string
  placeholder?: string
  confirmLabel?: string
  pending?: boolean
  /** Optional extra fields rendered above the reason input. */
  extra?: React.ReactNode
  onConfirm: (reason: string) => void
}) {
  const [reason, setReason] = React.useState("")

  function handleOpenChange(next: boolean) {
    if (!next) setReason("")
    onOpenChange(next)
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="max-w-md rounded-2xl">
        <DialogHeader>
          <DialogTitle className="text-[15px] font-semibold tracking-tight">
            {title}
          </DialogTitle>
          {description && (
            <DialogDescription className="text-[12px]">
              {description}
            </DialogDescription>
          )}
        </DialogHeader>
        <div className="space-y-3">
          {extra}
          <label className="block text-[12px] font-medium text-foreground">
            {label}
            <textarea
              value={reason}
              onChange={(event) => setReason(event.target.value)}
              placeholder={placeholder}
              rows={3}
              className="mt-1.5 block w-full resize-none rounded-xl border border-border bg-card px-3 py-2 text-[13px] outline-none placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring"
            />
          </label>
        </div>
        <DialogFooter>
          <Button
            variant="outline"
            size="sm"
            className="rounded-lg text-[12px]"
            onClick={() => onOpenChange(false)}
          >
            Cancel
          </Button>
          <Button
            size="sm"
            className="rounded-lg text-[12px]"
            disabled={pending || !reason.trim()}
            onClick={() => onConfirm(reason)}
          >
            {pending ? "Working…" : confirmLabel}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
