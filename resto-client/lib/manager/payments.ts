/**
 * Payments overview derivations — operational settlement only.
 *
 * Separates collections (captured money) from balances (what guests still
 * owe) per Plan/all/12. Cost/profit figures are intentionally absent.
 */
import type { ManagerOrderLike } from "./attention"
import { balanceOf, paidAmountOf } from "./attention"

export type OutstandingOrder = {
  id: string
  publicReference: string
  tableLabel: string | null
  status: string
  paymentStatus: string
  totalMinor: number
  paidMinor: number
  balanceMinor: number
  placedAt: string
}

export function outstandingOrders(
  orders: readonly ManagerOrderLike[]
): OutstandingOrder[] {
  return orders
    .filter((order) => balanceOf(order) > 0)
    .map((order) => ({
      id: order.id,
      publicReference: order.publicReference,
      tableLabel: order.tableLabel ?? null,
      status: order.status,
      paymentStatus: order.paymentStatus,
      totalMinor: order.total,
      paidMinor: paidAmountOf(order),
      balanceMinor: balanceOf(order),
      placedAt: order.placedAt,
    }))
    .sort((a, b) => b.balanceMinor - a.balanceMinor)
}

export type PaymentMethodSlice = {
  method: string
  count: number
  totalMinor: number
}

export type PaymentOverview = {
  capturedMinor: number
  refundsMinor: number
  outstandingMinor: number
  outstandingCount: number
  methods: PaymentMethodSlice[]
}

export function paymentOverview(args: {
  orders: readonly ManagerOrderLike[]
  summary: {
    payments: {
      capturedMinor: number
      methods: Record<string, { count: number; totalMinor: number }>
    }
    refunds: { count: number; totalMinor: number }
  }
}): PaymentOverview {
  const balances = outstandingOrders(args.orders)
  return {
    capturedMinor: args.summary.payments.capturedMinor,
    refundsMinor: args.summary.refunds.totalMinor,
    outstandingMinor: balances.reduce((sum, o) => sum + o.balanceMinor, 0),
    outstandingCount: balances.length,
    methods: Object.entries(args.summary.payments.methods)
      .map(([method, value]) => ({
        method,
        count: value.count,
        totalMinor: value.totalMinor,
      }))
      .sort((a, b) => b.totalMinor - a.totalMinor),
  }
}

const METHOD_LABELS: Record<string, string> = {
  card_online: "Card (online)",
  cash: "Cash",
  wallet: "Wallet",
  card: "Card",
}

export function methodLabel(method: string): string {
  return METHOD_LABELS[method] ?? method
}
