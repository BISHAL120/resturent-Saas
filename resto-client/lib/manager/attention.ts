/**
 * Manager attention queue + live metrics — pure derivations over the shared
 * mock orders, service requests and floor tables.
 *
 * Stage targets define what "late" means per lifecycle step. They are
 * deliberately explicit (Plan/all/10: every metric exposes its definition).
 */

export type ManagerOrderLike = {
  id: string
  publicReference: string
  status: string
  paymentStatus: string
  orderingMode?: string | null
  tableLabel?: string | null
  total: number
  amountPaidMinor?: number
  placedAt: string
  items?: Array<{ status?: string | null }> | null
}

export type ManagerRequestLike = {
  id: string
  tableLabel: string | null
  type: string
  status: string
  priority: string
  createdAt: string
  assignedToId: string | null
}

export type ManagerFloorTableLike = {
  id: string
  label: string
  floor: string
  state: "available" | "reserved" | "seated" | "bill" | "blocked" | "cleaning"
  guests: number | null
  totalMinor: number
  openRequests: number
  readyCount: number
}

const ACTIVE_STATUSES = new Set([
  "draft",
  "submitted",
  "accepted",
  "preparing",
  "ready",
  "served",
])

/** Minutes a ticket may sit in each stage before it counts as late. */
export const STAGE_TARGET_MINUTES: Record<string, number> = {
  submitted: 5,
  accepted: 10,
  preparing: 20,
  ready: 5,
}

/** Minutes a guest call may wait before it is overdue. */
export const CALL_TARGET_MINUTES = 10

export function orderAgeMinutes(
  order: { placedAt: string },
  now: number
): number {
  return Math.max(
    0,
    Math.floor((now - new Date(order.placedAt).getTime()) / 60_000)
  )
}

export function requestAgeMinutes(
  request: { createdAt: string },
  now: number
): number {
  return Math.max(
    0,
    Math.floor((now - new Date(request.createdAt).getTime()) / 60_000)
  )
}

export function isOrderActive(order: { status: string }): boolean {
  return ACTIVE_STATUSES.has(order.status)
}

export function isOrderLate(order: ManagerOrderLike, now: number): boolean {
  const target = STAGE_TARGET_MINUTES[order.status]
  if (target == null) return false
  return orderAgeMinutes(order, now) > target
}

export function paidAmountOf(order: ManagerOrderLike): number {
  return (
    order.amountPaidMinor ?? (order.paymentStatus === "paid" ? order.total : 0)
  )
}

export function balanceOf(order: ManagerOrderLike): number {
  if (order.status === "cancelled" || order.status === "rejected") return 0
  return Math.max(0, order.total - paidAmountOf(order))
}

export type ManagerMetrics = {
  activeOrders: number
  lateOrders: number
  readyAwaitingService: number
  openCalls: number
  overdueCalls: number
  occupiedTables: number
  outstandingMinor: number
}

export function computeManagerMetrics(args: {
  orders: readonly ManagerOrderLike[]
  requests: readonly ManagerRequestLike[]
  tables: readonly ManagerFloorTableLike[]
  now: number
}): ManagerMetrics {
  const { orders, requests, tables, now } = args
  const active = orders.filter(isOrderActive)
  const openCalls = requests.filter((r) =>
    ["new", "acknowledged", "in_progress"].includes(r.status)
  )
  return {
    activeOrders: active.length,
    lateOrders: active.filter((order) => isOrderLate(order, now)).length,
    readyAwaitingService: active.reduce(
      (sum, order) =>
        sum +
        (order.items ?? []).filter((item) => item.status === "ready").length,
      0
    ),
    openCalls: openCalls.length,
    overdueCalls: openCalls.filter(
      (r) => requestAgeMinutes(r, now) > CALL_TARGET_MINUTES
    ).length,
    occupiedTables: tables.filter((t) => ["seated", "bill"].includes(t.state))
      .length,
    outstandingMinor: orders.reduce((sum, order) => sum + balanceOf(order), 0),
  }
}

export type AttentionKind =
  | "unaccepted_order"
  | "late_order"
  | "ready_awaiting_service"
  | "overdue_call"
  | "unassigned_call"
  | "bill_requested"

export type AttentionItem = {
  id: string
  kind: AttentionKind
  severity: "critical" | "warning" | "info"
  title: string
  detail: string
  href: string
  at: string
  ageMinutes: number | null
}

const SEVERITY_RANK: Record<AttentionItem["severity"], number> = {
  critical: 0,
  warning: 1,
  info: 2,
}

/** Action-first queue: most urgent (and oldest) first. */
export function buildAttentionQueue(args: {
  orders: readonly ManagerOrderLike[]
  requests: readonly ManagerRequestLike[]
  tables: readonly ManagerFloorTableLike[]
  now: number
}): AttentionItem[] {
  const { orders, requests, tables, now } = args
  const items: AttentionItem[] = []

  for (const order of orders) {
    if (order.status === "submitted") {
      const age = orderAgeMinutes(order, now)
      items.push({
        id: `att_sub_${order.id}`,
        kind: "unaccepted_order",
        severity: "critical",
        title: `Order ${order.publicReference} not accepted`,
        detail: `${order.tableLabel ?? "Counter"} · waiting ${age}m`,
        href: `/manager/orders/${order.id}`,
        at: order.placedAt,
        ageMinutes: age,
      })
      continue
    }
    if (isOrderActive(order) && isOrderLate(order, now)) {
      const age = orderAgeMinutes(order, now)
      const target = STAGE_TARGET_MINUTES[order.status]
      items.push({
        id: `att_late_${order.id}`,
        kind: "late_order",
        severity: order.status === "preparing" ? "critical" : "warning",
        title: `${order.status === "ready" ? "Ready food" : "Ticket"} overdue · ${order.publicReference}`,
        detail: `${order.tableLabel ?? "Counter"} · ${age}m in ${order.status} (target ${target}m)`,
        href: `/manager/orders/${order.id}`,
        at: order.placedAt,
        ageMinutes: age,
      })
    }
  }

  for (const table of tables) {
    if (table.readyCount > 0 && table.state !== "bill") {
      items.push({
        id: `att_ready_${table.id}`,
        kind: "ready_awaiting_service",
        severity: "warning",
        title: `${table.readyCount} dish${table.readyCount === 1 ? "" : "es"} ready at ${table.label}`,
        detail: "Awaiting service handover",
        href: `/manager/floor/tables/${table.id}`,
        at: new Date(now).toISOString(),
        ageMinutes: null,
      })
    }
  }

  for (const request of requests) {
    if (!["new", "acknowledged", "in_progress"].includes(request.status)) {
      continue
    }
    const age = requestAgeMinutes(request, now)
    const table = request.tableLabel ?? "Counter"
    if (age > CALL_TARGET_MINUTES) {
      items.push({
        id: `att_od_${request.id}`,
        kind: "overdue_call",
        severity: "critical",
        title: `Guest call overdue · ${table}`,
        detail: `${request.type} waiting ${age}m (target ${CALL_TARGET_MINUTES}m)`,
        href: `/manager/service-requests`,
        at: request.createdAt,
        ageMinutes: age,
      })
      continue
    }
    if (request.status === "new" && !request.assignedToId) {
      items.push({
        id: `att_un_${request.id}`,
        kind: "unassigned_call",
        severity: "warning",
        title: `Unassigned call · ${table}`,
        detail: `${request.type} · ${age}m old · no owner`,
        href: `/manager/service-requests`,
        at: request.createdAt,
        ageMinutes: age,
      })
      continue
    }
    if (request.type === "bill") {
      items.push({
        id: `att_bill_${request.id}`,
        kind: "bill_requested",
        severity: "info",
        title: `Bill requested · ${table}`,
        detail: `Waiting ${age}m`,
        href: `/manager/service-requests`,
        at: request.createdAt,
        ageMinutes: age,
      })
    }
  }

  return items.sort((a, b) => {
    const sev = SEVERITY_RANK[a.severity] - SEVERITY_RANK[b.severity]
    if (sev !== 0) return sev
    return (b.ageMinutes ?? 0) - (a.ageMinutes ?? 0)
  })
}
