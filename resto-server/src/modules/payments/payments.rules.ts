/**
 * Pure payment rules: balance and derived payment status.
 */
export type PaymentStatusName = "unpaid" | "partial" | "paid" | "refunded"

export function balanceOf(totalMinor: number, netPaidMinor: number): number {
  return Math.max(0, totalMinor - netPaidMinor)
}

export function paymentStatusFor(
  totalMinor: number,
  netPaidMinor: number,
  hasRefund: boolean,
): PaymentStatusName {
  if (netPaidMinor <= 0) return hasRefund ? "refunded" : "unpaid"
  return netPaidMinor >= totalMinor ? "paid" : "partial"
}

export function refundableOf(capturedMinor: number, refundedMinor: number): number {
  return Math.max(0, capturedMinor - refundedMinor)
}
