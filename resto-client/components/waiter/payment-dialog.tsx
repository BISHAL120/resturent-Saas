"use client"

import * as React from "react"

import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import type { MockPayment } from "@/lib/mock-data/waiter"
import { formatMoneyExact } from "./format"
import { ChipButton } from "./ui"

/** Cash/card recording for the mock demo. No payment processor is called. */
export function PaymentDialog({
  open,
  onOpenChange,
  balanceMinor,
  reference,
  paying,
  onPay,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  balanceMinor: number
  reference: string
  paying: boolean
  onPay: (amountMinor: number, method: MockPayment["method"]) => Promise<void>
}) {
  const [amount, setAmount] = React.useState((balanceMinor / 100).toFixed(2))
  const [method, setMethod] = React.useState<MockPayment["method"]>("cash")
  const [error, setError] = React.useState("")
  const [submitting, setSubmitting] = React.useState(false)
  // Parse cents exactly; disallow exponent notation and sub-cent amounts.
  const validFormat = /^\d+(\.\d{1,2})?$/.test(amount)
  const amountMinor = Math.round(Number(amount) * 100)
  const valid =
    validFormat &&
    Number.isSafeInteger(amountMinor) &&
    amountMinor > 0 &&
    amountMinor <= balanceMinor
  const busy = paying || submitting

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    if (!valid || busy) return
    setSubmitting(true)
    setError("")
    try {
      await onPay(amountMinor, method)
      onOpenChange(false)
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!busy) onOpenChange(next)
      }}
    >
      <DialogContent className="waiter-scope rounded-[20px] sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Take payment</DialogTitle>
          <DialogDescription>
            {reference} · {formatMoneyExact(balanceMinor)} remaining
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-4">
          <fieldset disabled={busy} className="space-y-3">
            <legend className="mb-2 text-[12px] font-bold">
              Payment method
            </legend>
            <div className="flex gap-2">
              <ChipButton
                active={method === "cash"}
                onClick={() => setMethod("cash")}
              >
                Cash
              </ChipButton>
              <ChipButton
                active={method === "card"}
                onClick={() => setMethod("card")}
              >
                Card
              </ChipButton>
            </div>
            <label className="block text-[12px] font-bold">
              Amount (USD)
              <input
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                inputMode="decimal"
                aria-describedby="payment-help"
                className="mt-1 block h-12 w-full rounded-xl border border-[var(--waiter-divider)] bg-[var(--waiter-surface)] px-3 text-base outline-none focus-visible:ring-2 focus-visible:ring-[#fc8019]"
              />
            </label>
            <button
              type="button"
              onClick={() => setAmount((balanceMinor / 100).toFixed(2))}
              className="text-[12px] font-bold text-[#fc8019]"
            >
              Use full balance
            </button>
          </fieldset>
          <p
            id="payment-help"
            className="text-[11px] text-[var(--waiter-muted)]"
          >
            Record a partial or full payment. The table stays open until all
            dishes are served and you clear it.
          </p>
          {!valid && amount !== "" && (
            <p role="alert" className="text-[12px] text-destructive">
              Enter an amount from $0.01 to {formatMoneyExact(balanceMinor)},
              with up to two decimal places.
            </p>
          )}
          {error && (
            <p role="alert" className="text-[12px] text-destructive">
              {error}
            </p>
          )}
          <Button
            type="submit"
            disabled={!valid || busy}
            className="h-12 w-full rounded-xl"
          >
            {busy ? "Recording…" : "Record payment"}
          </Button>
          <p className="text-center text-[10px] text-[var(--waiter-muted)]">
            Demo payment · no money is charged
          </p>
        </form>
      </DialogContent>
    </Dialog>
  )
}
