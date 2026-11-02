/**
 * Manager activity log — append-only in-session event store.
 *
 * Every manager-visible action records who/what/when/reason so the
 * Operations → Activity log reflects real (mock) events. Mirrors the
 * audit minimum from Plan/all/06: actor, entity, action, reason, time.
 *
 * Mock-only: events live in module memory and reset on reload.
 */

export type ManagerEvent = {
  id: string
  at: string
  actor: string
  action: string
  entityType: "order" | "menu_item" | "table" | "service_request" | "operations"
  entityId: string
  /** Human reference shown in the log, e.g. order ref or dish name. */
  reference: string
  reason: string | null
  detail: string | null
}

const minutesAgo = (m: number) =>
  new Date(Date.now() - m * 60_000).toISOString()

let seq = 0

const events: ManagerEvent[] = [
  {
    id: `evt_seed_${++seq}`,
    at: minutesAgo(42),
    actor: "Riley Davis",
    action: "order.accepted",
    entityType: "order",
    entityId: "ord_103",
    reference: "ORD-8494",
    reason: null,
    detail: "Accepted within target (2m)",
  },
  {
    id: `evt_seed_${++seq}`,
    at: minutesAgo(31),
    actor: "Marco Silva",
    action: "menu.sold_out",
    entityType: "menu_item",
    entityId: "menu_4",
    reference: "Wood-Roasted Mediterranean Octopus",
    reason: "Octopus delivery short-shipped",
    detail: "Restored after next delivery",
  },
  {
    id: `evt_seed_${++seq}`,
    at: minutesAgo(18),
    actor: "Sara Chen",
    action: "table.cleaning.completed",
    entityType: "table",
    entityId: "tbl_5",
    reference: "Patio 1",
    reason: null,
    detail: "Ready to seat",
  },
  {
    id: `evt_seed_${++seq}`,
    at: minutesAgo(7),
    actor: "Riley Davis",
    action: "service_request.acknowledged",
    entityType: "service_request",
    entityId: "sr_1",
    reference: "Table 4 · water",
    reason: null,
    detail: "Assigned to floor team",
  },
]

export function recordManagerEvent(input: {
  actor?: string
  action: string
  entityType: ManagerEvent["entityType"]
  entityId: string
  reference: string
  reason?: string | null
  detail?: string | null
}): ManagerEvent {
  const event: ManagerEvent = {
    id: `evt_${Date.now().toString(36)}_${++seq}`,
    at: new Date().toISOString(),
    actor: input.actor ?? "Manager",
    action: input.action,
    entityType: input.entityType,
    entityId: input.entityId,
    reference: input.reference,
    reason: input.reason?.trim() ? input.reason.trim() : null,
    detail: input.detail?.trim() ? input.detail.trim() : null,
  }
  events.unshift(event)
  return event
}

/** Newest first. Copies so React Query sees fresh references. */
export function listManagerEvents(): ManagerEvent[] {
  return events.map((event) => ({ ...event }))
}
