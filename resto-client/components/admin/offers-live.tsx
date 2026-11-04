"use client"

/**
 * Admin offers — create discount codes, toggle availability and delete.
 */
import * as React from "react"

import { ConfirmDialog } from "@/components/dashboard/confirm-dialog"
import { EmptyState } from "@/components/dashboard/empty-state"
import { PageHeader } from "@/components/dashboard/page-header"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { formatMoney } from "@/lib/format"
import { priceToMinor } from "@/lib/price-input"

import {
  useAdminOffers,
  useCreateOffer,
  useDeleteOffer,
  useUpdateOffer,
  type AdminOffer,
} from "./queries/offers"

export function OffersLive() {
  const query = useAdminOffers()
  const update = useUpdateOffer()
  const remove = useDeleteOffer()
  const [adding, setAdding] = React.useState(false)
  const [deleting, setDeleting] = React.useState<AdminOffer | null>(null)

  const offers = query.data ?? []

  return (
    <div>
      <PageHeader
        title="Offers"
        subtitle="Discount codes guests can apply at checkout."
        actions={
          <Button className="rounded-xl" onClick={() => setAdding(true)}>
            Create offer
          </Button>
        }
      />

      {query.isError ? (
        <div className="rounded-2xl border border-destructive/30 bg-destructive/5 p-6 space-y-3">
          <p className="text-sm text-destructive">
            {query.error instanceof Error ? query.error.message : "Could not load offers."}
          </p>
          <Button variant="outline" className="rounded-xl" onClick={() => void query.refetch()}>
            Retry
          </Button>
        </div>
      ) : query.isPending ? (
        <div className="h-40 animate-pulse rounded-2xl border border-border bg-muted/30" />
      ) : offers.length === 0 ? (
        <EmptyState
          title="No offers yet"
          description="Create a percentage or fixed discount for guests."
        />
      ) : (
        <div className="overflow-hidden rounded-2xl border border-border bg-card">
          <table className="w-full text-sm">
            <thead className="bg-muted/40 text-left text-xs uppercase tracking-wide text-muted-foreground">
              <tr>
                <th className="px-4 py-2.5 font-medium">Offer</th>
                <th className="px-4 py-2.5 font-medium">Value</th>
                <th className="px-4 py-2.5 font-medium">Minimum</th>
                <th className="px-4 py-2.5 font-medium">Redemptions</th>
                <th className="px-4 py-2.5 font-medium">Status</th>
                <th className="px-4 py-2.5" />
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {offers.map((offer) => (
                <tr key={offer.id}>
                  <td className="px-4 py-3">
                    <p className="font-mono text-xs text-muted-foreground">{offer.code}</p>
                    <p className="font-medium">{offer.title}</p>
                  </td>
                  <td className="px-4 py-3">
                    {offer.type === "percent"
                      ? offer.value + "%"
                      : formatMoney(offer.value)}
                  </td>
                  <td className="px-4 py-3 text-muted-foreground">
                    {offer.minOrderMinor === 0 ? "—" : formatMoney(offer.minOrderMinor)}
                  </td>
                  <td className="px-4 py-3 tabular-nums">
                    {offer.redemptionCount}
                    {offer.maxRedemptions ? " / " + offer.maxRedemptions : ""}
                  </td>
                  <td className="px-4 py-3">
                    <Badge
                      variant={offer.active ? "default" : "secondary"}
                      className="text-[10px]"
                    >
                      {offer.active ? "Active" : "Paused"}
                    </Badge>
                    {offer.endsAt && (
                      <p className="mt-1 text-[10px] text-muted-foreground">
                        until {offer.endsAt.slice(0, 10)}
                      </p>
                    )}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <div className="flex justify-end gap-1.5">
                      <Button
                        size="sm"
                        variant="outline"
                        className="h-8 rounded-lg"
                        disabled={update.isPending}
                        onClick={() =>
                          update.mutate({ offerId: offer.id, active: !offer.active })
                        }
                      >
                        {offer.active ? "Pause" : "Activate"}
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        className="h-8 rounded-lg text-destructive"
                        onClick={() => setDeleting(offer)}
                      >
                        Delete
                      </Button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {(update.isError || remove.isError) && (
        <p className="mt-3 text-xs text-destructive">
          {((update.error ?? remove.error) as Error | null)?.message ??
            "Could not update the offer."}
        </p>
      )}

      <OfferDialog open={adding} onClose={() => setAdding(false)} />

      <ConfirmDialog
        open={deleting !== null}
        onOpenChange={(open) => {
          if (!open) setDeleting(null)
        }}
        title="Delete offer?"
        description={
          deleting
            ? "Removes " + deleting.code + ". Past redemptions keep their recorded amount."
            : undefined
        }
        confirmLabel="Delete"
        destructive
        loading={remove.isPending}
        onConfirm={() => {
          if (!deleting) return
          remove.mutate(deleting.id, { onSuccess: () => setDeleting(null) })
        }}
      />
    </div>
  )
}

function OfferDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const create = useCreateOffer()
  const [code, setCode] = React.useState("")
  const [title, setTitle] = React.useState("")
  const [type, setType] = React.useState<"percent" | "fixed">("percent")
  const [value, setValue] = React.useState("")
  const [minimum, setMinimum] = React.useState("")
  const [endsAt, setEndsAt] = React.useState("")
  const [maxRedemptions, setMaxRedemptions] = React.useState("")

  const percent = Number(value)
  const fixedMinor = priceToMinor(value)
  const validValue =
    type === "percent"
      ? Number.isInteger(percent) && percent >= 0 && percent <= 100
      : fixedMinor !== null && fixedMinor > 0
  const minimumMinor = minimum.trim() === "" ? 0 : priceToMinor(minimum)
  const maxCount =
    maxRedemptions.trim() === "" ? null : Number.parseInt(maxRedemptions, 10)

  function reset() {
    setCode("")
    setTitle("")
    setType("percent")
    setValue("")
    setMinimum("")
    setEndsAt("")
    setMaxRedemptions("")
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) {
          reset()
          onClose()
        }
      }}
    >
      <DialogContent className="max-w-md rounded-2xl">
        <DialogHeader>
          <DialogTitle className="text-[15px] font-semibold">Create offer</DialogTitle>
        </DialogHeader>

        <div className="space-y-3">
          <label className="block text-xs font-medium" htmlFor="offer-code">
            Code
          </label>
          <Input
            id="offer-code"
            value={code}
            onChange={(event) => setCode(event.target.value.toUpperCase())}
            placeholder="SAVE10"
            className="rounded-xl font-mono"
          />

          <label className="block text-xs font-medium" htmlFor="offer-title">
            Title
          </label>
          <Input
            id="offer-title"
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            placeholder="10% off mains"
            className="rounded-xl"
          />

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium" htmlFor="offer-type">
                Type
              </label>
              <select
                id="offer-type"
                value={type}
                onChange={(event) => setType(event.target.value as "percent" | "fixed")}
                className="mt-1 h-9 w-full rounded-xl border border-border bg-card px-2 text-sm"
              >
                <option value="percent">Percent</option>
                <option value="fixed">Fixed</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium" htmlFor="offer-value">
                {type === "percent" ? "Percent (%)" : "Amount"}
              </label>
              <Input
                id="offer-value"
                value={value}
                onChange={(event) => setValue(event.target.value)}
                placeholder={type === "percent" ? "10" : "5.00"}
                inputMode="decimal"
                className="mt-1 rounded-xl"
              />
            </div>
          </div>

          <label className="block text-xs font-medium" htmlFor="offer-min">
            Minimum order (optional)
          </label>
          <Input
            id="offer-min"
            value={minimum}
            onChange={(event) => setMinimum(event.target.value)}
            placeholder="20.00"
            inputMode="decimal"
            className="rounded-xl"
          />

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium" htmlFor="offer-ends">
                Ends at (optional)
              </label>
              <Input
                id="offer-ends"
                type="datetime-local"
                value={endsAt}
                onChange={(event) => setEndsAt(event.target.value)}
                className="mt-1 rounded-xl text-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-medium" htmlFor="offer-max">
                Max redemptions (optional)
              </label>
              <Input
                id="offer-max"
                type="number"
                min={1}
                value={maxRedemptions}
                onChange={(event) => setMaxRedemptions(event.target.value)}
                className="mt-1 rounded-xl"
              />
            </div>
          </div>

          {create.isError && (
            <p className="text-xs text-destructive">
              {create.error instanceof Error ? create.error.message : "Could not save."}
            </p>
          )}
        </div>

        <DialogFooter>
          <Button variant="ghost" className="rounded-xl" onClick={onClose}>
            Cancel
          </Button>
          <Button
            className="rounded-xl"
            disabled={
              create.isPending ||
              code.trim().length < 3 ||
              title.trim() === "" ||
              !validValue ||
              minimumMinor === null ||
              (maxCount !== null && (!Number.isInteger(maxCount) || maxCount < 1))
            }
            onClick={() => {
              create.mutate(
                {
                  code: code.trim(),
                  title: title.trim(),
                  type,
                  value: type === "percent" ? percent : (fixedMinor ?? 0),
                  minOrderMinor: minimumMinor ?? 0,
                  ...(endsAt
                    ? { endsAt: new Date(endsAt).toISOString() }
                    : {}),
                  ...(maxCount !== null ? { maxRedemptions: maxCount } : {}),
                },
                {
                  onSuccess: () => {
                    reset()
                    onClose()
                  },
                },
              )
            }}
          >
            {create.isPending ? "Saving…" : "Create offer"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
