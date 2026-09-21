/**
 * Order state machine. Defines allowed transitions for guest + staff flows.
 *
 *  draft → submitted
 *  submitted → accepted | rejected | cancelled
 *  accepted → preparing | cancelled
 *  preparing → ready | cancelled
 *  ready → served | cancelled
 *  served → completed
 *  completed → (terminal)
 *  cancelled → (terminal)
 *  rejected → (terminal)
 *
 * Any state can go to cancelled EXCEPT completed / cancelled / rejected.
 */

export const ORDER_STATES = [
  "draft",
  "submitted",
  "accepted",
  "preparing",
  "ready",
  "served",
  "completed",
  "cancelled",
  "rejected",
] as const
export type OrderStatus = (typeof ORDER_STATES)[number]

const allowed: Record<OrderStatus, OrderStatus[]> = {
  draft: ["submitted", "cancelled"],
  submitted: ["accepted", "rejected", "cancelled"],
  accepted: ["preparing", "cancelled"],
  preparing: ["ready", "cancelled"],
  ready: ["served", "cancelled"],
  served: ["completed"],
  completed: [],
  cancelled: [],
  rejected: [],
}

export function canTransition(from: OrderStatus, to: OrderStatus): boolean {
  return allowed[from]?.includes(to) ?? false
}

export function assertTransition(from: OrderStatus, to: OrderStatus): void {
  if (!canTransition(from, to)) {
    throw new Error(`Illegal order transition: ${from} → ${to}`)
  }
}