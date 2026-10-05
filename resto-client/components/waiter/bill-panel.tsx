import { PaymentStatusPill } from "@/components/dashboard/status-pills"
import { balanceFor, paidAmountFor } from "@/lib/mock-data/waiter"
import { Button } from "@/components/ui/button"

import { formatMoneyExact } from "./format"
import type { OrderListItem } from "@/components/dashboard/queries/orders"

/** Bill details for the table's order, with the take-payment action. */
export function BillPanel({
  order,
  canPay,
  paying,
  onRequestPay,
}: {
  order: OrderListItem
  canPay: boolean
  paying: boolean
  onRequestPay: () => void
}) {
  const balance = balanceFor(order)
  // A fresh/empty draft has balance 0 but nothing has been settled yet.
  const paid = order.total > 0 && balance === 0

  return (
    <div className="space-y-3 rounded-2xl border border-[var(--waiter-divider)] bg-card p-4">
      <div className="flex items-center justify-between">
        <div className="text-[15px] font-extrabold tracking-tight text-[var(--waiter-ink)]">
          Bill details
        </div>
        <PaymentStatusPill status={order.paymentStatus} />
      </div>

      <dl className="space-y-2 text-[13px]">
        <div className="flex justify-between">
          <dt className="text-[var(--waiter-muted)]">Item total</dt>
          <dd className="font-semibold text-[var(--waiter-ink)] tabular-nums">
            {formatMoneyExact(order.subtotal)}
          </dd>
        </div>
        <div className="flex justify-between">
          <dt className="text-[var(--waiter-muted)]">Taxes</dt>
          <dd className="font-semibold text-[var(--waiter-ink)] tabular-nums">
            {formatMoneyExact(order.taxTotal)}
          </dd>
        </div>
        {order.tipTotal > 0 && (
          <div className="flex justify-between">
            <dt className="text-[var(--waiter-muted)]">Tip</dt>
            <dd className="font-semibold text-[var(--waiter-ink)] tabular-nums">
              {formatMoneyExact(order.tipTotal)}
            </dd>
          </div>
        )}
        <div className="border-t border-dashed border-[var(--waiter-divider)]" />
        <div className="flex justify-between text-[16px] font-extrabold text-[var(--waiter-ink)]">
          <dt>Bill total</dt>
          <dd className="tabular-nums">{formatMoneyExact(order.total)}</dd>
        </div>
        <div className="flex justify-between text-[#48c479]">
          <dt>Paid so far</dt>
          <dd className="font-semibold tabular-nums">
            {formatMoneyExact(paidAmountFor(order))}
          </dd>
        </div>
        <div className="flex justify-between rounded-lg bg-[var(--waiter-surface)] p-2 text-[16px] font-extrabold text-[var(--waiter-ink)]">
          <dt>Remaining</dt>
          <dd className="tabular-nums">{formatMoneyExact(balance)}</dd>
        </div>
      </dl>
      {!!order.paymentRecords?.length && (
        <ul
          aria-label="Payments recorded"
          className="space-y-1 text-[11px] text-[var(--waiter-muted)]"
        >
          {order.paymentRecords.map((payment) => (
            <li key={payment.id} className="flex justify-between gap-2">
              <span className="capitalize">{payment.method} payment</span>
              <span className="tabular-nums">
                {formatMoneyExact(payment.amountMinor)}
              </span>
            </li>
          ))}
        </ul>
      )}

      <Button
        className="h-12 w-full rounded-xl text-[12px] font-extrabold tracking-[0.08em] uppercase"
        disabled={!canPay || paying || paid}
        onClick={onRequestPay}
      >
        {order.status === "cancelled"
          ? "Order cancelled"
          : paid
            ? "Settled"
            : paying
              ? "Recording…"
              : "Take payment"}
      </Button>

      {paid && order.status !== "completed" && (
        <p className="text-[11px] text-[var(--waiter-muted)]">
          Payment is settled. Clear the table after all dishes are served.
        </p>
      )}
      {!canPay && !paid && order.status !== "cancelled" && (
        <p className="text-[11px] text-[var(--waiter-muted)]">
          Send the order to the kitchen before taking payment.
        </p>
      )}
    </div>
  )
}
