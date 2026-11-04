/** Shared order-queue derivations used by admin and manager overviews. */
export const ACTIVE_STATUSES = [
  "submitted",
  "accepted",
  "preparing",
  "ready",
  "served",
] as const

export function isActiveOrder(order: { status: string }): boolean {
  return (ACTIVE_STATUSES as readonly string[]).includes(order.status)
}

export function activeOrders<T extends { status: string }>(orders: readonly T[]): T[] {
  return orders.filter(isActiveOrder)
}

export function orderPipeline<T extends { status: string }>(
  orders: readonly T[],
): { submitted: number; preparing: number; ready: number; total: number } {
  let submitted = 0
  let preparing = 0
  let ready = 0
  for (const order of orders) {
    if (!isActiveOrder(order)) continue
    if (order.status === "submitted") submitted += 1
    else if (order.status === "ready") ready += 1
    else preparing += 1
  }
  return { submitted, preparing, ready, total: submitted + preparing + ready }
}

export function averageOrderMinor(grossMinor: number, count: number): number {
  if (count <= 0) return 0
  return Math.round(grossMinor / count)
}
