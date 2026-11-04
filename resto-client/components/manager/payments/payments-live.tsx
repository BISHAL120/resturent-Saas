"use client"

/**
 * Manager payments — captured payments and refunds.
 */
import { EmptyState } from "@/components/dashboard/empty-state"
import { PageHeader } from "@/components/dashboard/page-header"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { formatMoney } from "@/lib/format"

import { useManagerPayments } from "../queries/live"

export function PaymentsLive() {
  const query = useManagerPayments()
  const payments = query.data?.items ?? []
  const captured = payments
    .filter((payment) => payment.type === "payment")
    .reduce((sum, payment) => sum + payment.amountMinor, 0)
  const refunded = payments
    .filter((payment) => payment.type === "refund")
    .reduce((sum, payment) => sum + payment.amountMinor, 0)

  return (
    <div>
      <PageHeader
        title="Payments"
        subtitle="Captured payments and refunds, newest first."
        actions={
          <Badge variant="outline" className="rounded-lg text-xs">
            {formatMoney(captured)} captured · {formatMoney(refunded)} refunded
          </Badge>
        }
      />

      {query.isError ? (
        <div className="rounded-2xl border border-destructive/30 bg-destructive/5 p-6 space-y-3">
          <p className="text-sm text-destructive">
            {query.error instanceof Error ? query.error.message : "Could not load payments."}
          </p>
          <Button variant="outline" className="rounded-xl" onClick={() => void query.refetch()}>
            Retry
          </Button>
        </div>
      ) : query.isPending ? (
        <div className="h-40 animate-pulse rounded-2xl border border-border bg-muted/30" />
      ) : payments.length === 0 ? (
        <EmptyState
          title="No payments yet"
          description="Staff take payments from the waiter table workspace."
        />
      ) : (
        <div className="overflow-hidden rounded-2xl border border-border bg-card">
          <table className="w-full text-sm">
            <thead className="bg-muted/40 text-left text-xs uppercase tracking-wide text-muted-foreground">
              <tr>
                <th className="px-4 py-2.5 font-medium">Reference</th>
                <th className="px-4 py-2.5 font-medium">Order</th>
                <th className="px-4 py-2.5 font-medium">Type</th>
                <th className="px-4 py-2.5 font-medium">Method</th>
                <th className="px-4 py-2.5 text-right font-medium">Amount</th>
                <th className="px-4 py-2.5 font-medium">Time</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {payments.map((payment) => (
                <tr key={payment.id}>
                  <td className="px-4 py-3 font-mono text-xs">{payment.reference}</td>
                  <td className="px-4 py-3 font-mono text-[11px] text-muted-foreground">
                    {payment.orderId.slice(-8)}
                  </td>
                  <td className="px-4 py-3 capitalize">{payment.type}</td>
                  <td className="px-4 py-3 capitalize text-muted-foreground">
                    {payment.method}
                  </td>
                  <td className="px-4 py-3 text-right tabular-nums">
                    {payment.type === "refund" ? "−" : ""}
                    {formatMoney(payment.amountMinor)}
                  </td>
                  <td className="px-4 py-3 text-xs text-muted-foreground">
                    {payment.createdAt.slice(11, 16)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
