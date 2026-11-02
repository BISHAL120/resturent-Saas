/**
 * Manager ETA overrides — promised-time corrections per order.
 *
 * Mock-only module state; every change records an activity event with its
 * reason (plan §5.2: reasoned ETA updates with audit).
 */
import { recordManagerEvent } from "./events"

export type OrderEta = {
  minutes: number
  reason: string | null
  at: string
}

const overrides = new Map<string, OrderEta>()

const listeners = new Set<() => void>()
let version = 0

function emit(): void {
  version += 1
  for (const listener of listeners) listener()
}

export function subscribeOrderEta(listener: () => void): () => void {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

export function orderEtaVersion(): number {
  return version
}

export function getOrderEta(orderId: string): OrderEta | null {
  return overrides.get(orderId) ?? null
}

export function setOrderEta(input: {
  orderId: string
  reference: string
  minutes: number
  reason: string
}): OrderEta {
  const override: OrderEta = {
    minutes: input.minutes,
    reason: input.reason.trim() || null,
    at: new Date().toISOString(),
  }
  overrides.set(input.orderId, override)
  recordManagerEvent({
    action: "order.eta_updated",
    entityType: "order",
    entityId: input.orderId,
    reference: input.reference,
    reason: override.reason,
    detail: `Promised time set to +${input.minutes}m`,
  })
  emit()
  return override
}
