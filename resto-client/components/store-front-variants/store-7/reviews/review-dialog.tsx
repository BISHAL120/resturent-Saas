"use client"

import * as React from "react"
import { Star } from "lucide-react"
import { toast } from "sonner"

import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { cn } from "@/lib/utils"

import { useRateStorefrontOrder } from "@/components/storefront/queries/orders"
import { useAddStorefrontReview } from "@/components/storefront/queries/storefront"

/** Write-a-review dialog — enabled for completed orders. */
export function ReviewDialog({
  open,
  onOpenChange,
  itemId,
  orderId,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  itemId: string | null
  orderId?: string
}) {
  const [rating, setRating] = React.useState(5)
  const [text, setText] = React.useState("")
  const addReview = useAddStorefrontReview()
  const rateOrder = useRateStorefrontOrder()
  const busy = addReview.isPending || rateOrder.isPending

  async function submit() {
    try {
      await addReview.mutateAsync({
        itemId,
        author: "Guest",
        rating,
        text,
      })
      if (orderId) {
        await rateOrder.mutateAsync({ orderId, rating })
      }
      toast.success("Thanks for the review!")
      setText("")
      setRating(5)
      onOpenChange(false)
    } catch (error) {
      toast.error((error as Error).message)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="store-scope w-[min(92vw,26rem)] rounded-3xl">
        <DialogHeader>
          <DialogTitle className="text-[18px] font-extrabold tracking-tight">
            How was it?
          </DialogTitle>
          <DialogDescription className="text-[12px]">
            Reviews appear on the dish page for other diners.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="flex items-center justify-center gap-1.5">
            {[1, 2, 3, 4, 5].map((score) => (
              <button
                key={score}
                type="button"
                aria-label={`${score} star${score === 1 ? "" : "s"}`}
                aria-pressed={rating === score}
                onClick={() => setRating(score)}
                className="grid size-11 place-items-center rounded-xl transition-transform active:scale-95"
              >
                <Star
                  className={cn(
                    "size-7",
                    score <= rating
                      ? "fill-[#fc8019] text-[#fc8019]"
                      : "text-[var(--store-divider)]"
                  )}
                  aria-hidden
                />
              </button>
            ))}
          </div>

          <label className="block text-[12px] font-bold text-[var(--store-ink)]">
            Your review
            <textarea
              value={text}
              onChange={(e) => setText(e.target.value)}
              rows={3}
              maxLength={400}
              placeholder="Tell us what stood out…"
              className="mt-1 block w-full resize-none rounded-xl border border-[var(--store-divider)] bg-[var(--store-surface)] p-3 text-base outline-none focus-visible:ring-2 focus-visible:ring-[#fc8019]"
            />
          </label>

          <Button
            className="h-11 w-full rounded-xl"
            disabled={busy || text.trim().length === 0}
            onClick={submit}
          >
            {busy ? "Posting…" : "Post review"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}
