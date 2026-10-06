/**
 * Shared storefront order tracking — pure status simulation.
 *
 * Demo-only: the compressed timeline makes tracking visibly advance in a
 * couple of minutes. Real deployments derive the stage from server order
 * events (Plan 06); swap `stageAt` for the event feed later.
 */
import type {
  FulfilmentMode,
  StorefrontOrder,
} from "@/lib/mock-data/storefront"

export type LiveStage =
  | "received"
  | "confirmed"
  | "in_queue"
  | "preparing"
  | "ready"
  | "handed_over"
  | "completed"
  | "cancelled"

export const ORDER_STAGES: Array<{
  id: Exclude<LiveStage, "cancelled">
  label: string
  hint: string
}> = [
  { id: "received", label: "Order received", hint: "We've got your order." },
  { id: "confirmed", label: "Confirmed", hint: "The restaurant accepted it." },
  { id: "in_queue", label: "In queue", hint: "Waiting for the kitchen." },
  { id: "preparing", label: "Preparing", hint: "Your food is on the fire." },
  { id: "ready", label: "Ready", hint: "Packed and ready to go." },
  { id: "handed_over", label: "On the way", hint: "Heading to you." },
  { id: "completed", label: "Completed", hint: "Enjoy your meal!" },
]

/** Seconds after the timeline start at which each stage begins. */
export const STAGE_OFFSETS_SEC = [0, 15, 30, 45, 90, 120, 150]

/** Timeline start: scheduled orders start at their slot, not at checkout. */
export function timelineStart(
  order: Pick<StorefrontOrder, "placedAt" | "scheduledFor">
): number {
  const placed = new Date(order.placedAt).getTime()
  if (!order.scheduledFor) return placed
  const scheduled = new Date(order.scheduledFor).getTime()
  return Number.isNaN(scheduled) ? placed : scheduled
}

export function stageIndexAt(
  order: Pick<StorefrontOrder, "placedAt" | "scheduledFor">,
  nowMs: number = Date.now()
): number {
  const start = timelineStart(order)
  if (nowMs < start) return 0
  const elapsedSec = (nowMs - start) / 1000
  let index = 0
  for (let i = 0; i < STAGE_OFFSETS_SEC.length; i++) {
    if (elapsedSec >= STAGE_OFFSETS_SEC[i]!) index = i
  }
  return index
}

export function stageAt(
  order: Pick<StorefrontOrder, "placedAt" | "scheduledFor" | "cancelled">,
  nowMs: number = Date.now()
): LiveStage {
  if (order.cancelled) return "cancelled"
  return ORDER_STAGES[stageIndexAt(order, nowMs)]!.id
}

/** Mode-aware label for the journey pill. */
export function stageLabel(mode: FulfilmentMode, stage: LiveStage): string {
  if (stage === "cancelled") return "Cancelled"
  if (stage === "handed_over") {
    if (mode === "delivery") return "Out for delivery"
    if (mode === "pickup") return "Ready for pickup"
    return "Served"
  }
  if (stage === "completed") {
    if (mode === "delivery") return "Delivered"
    if (mode === "pickup") return "Picked up"
    return "Completed"
  }
  return ORDER_STAGES.find((s) => s.id === stage)?.label ?? stage
}

/** Mode-aware one-liner used under each timeline step. */
export function stageHint(
  mode: FulfilmentMode,
  stage: (typeof ORDER_STAGES)[number]["id"]
): string {
  if (stage === "handed_over") {
    if (mode === "delivery") return "The rider is on the way."
    if (mode === "pickup") return "Waiting for you at the counter."
    return "Coming to your table."
  }
  if (stage === "completed") {
    if (mode === "delivery") return "Enjoy your meal!"
    if (mode === "pickup") return "Thanks for stopping by!"
    return "Thanks — see you again soon."
  }
  return ORDER_STAGES.find((s) => s.id === stage)?.hint ?? ""
}

/** Short ETA copy for the tracking header. */
export function etaLabelFor(mode: FulfilmentMode, stage: LiveStage): string {
  if (stage === "completed") return "Done"
  if (stage === "cancelled") return "Cancelled"
  if (mode === "delivery") return "25–35 min"
  if (mode === "pickup") return "15–20 min"
  return "At your table"
}

/**
 * Demo queue position: dine-in guests see how many tickets are ahead until
 * the kitchen starts their food. Real value comes from the order queue.
 */
export function queueAheadAt(
  order: Pick<
    StorefrontOrder,
    "placedAt" | "scheduledFor" | "mode" | "cancelled"
  >,
  nowMs: number = Date.now()
): number | null {
  if (order.cancelled || order.mode !== "dine_in") return null
  const index = stageIndexAt(order, nowMs)
  return index <= 2 ? 2 : null
}

export function isOrderActive(
  order: StorefrontOrder,
  nowMs: number = Date.now()
): boolean {
  const stage = stageAt(order, nowMs)
  return stage !== "completed" && stage !== "cancelled"
}
