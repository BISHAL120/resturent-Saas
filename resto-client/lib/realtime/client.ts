/**
 * Pure realtime helpers: socket URL derivation, reconnect backoff, envelope
 * parsing and the event → TanStack Query prefix mapping.
 *
 * Everything here is framework-free so it can be unit tested without a
 * browser, socket or React renderer.
 */

export type RealtimeScope = "staff" | "guest"

export const REALTIME_WS_PATH = "/api/v1/realtime/ws"

export type RealtimeTicket = {
  ticket: string
  expiresAt: string
  wsPath: string
}

export const REALTIME_EVENT_TYPES = [
  "order.created",
  "order.status_changed",
  "order.payment_status_changed",
  "delivery.updated",
  "reservation.created",
  "reservation.status_changed",
  "service_request.created",
  "service_request.status_changed",
  "notification.created",
  "inventory.low_stock",
] as const

export type RealtimeEventType = (typeof REALTIME_EVENT_TYPES)[number]

export type RealtimeEntityKind =
  | "order"
  | "reservation"
  | "service_request"
  | "notification"
  | "inventory"

export type RealtimeEntity = {
  kind: RealtimeEntityKind
  id: string
}

export type RealtimeEnvelope = {
  id: string
  type: RealtimeEventType
  organizationId: string
  branchId?: string
  entity: RealtimeEntity
  payload: Record<string, unknown>
  timestamp: string
}

const EVENT_TYPE_SET: ReadonlySet<string> = new Set(REALTIME_EVENT_TYPES)

const ENTITY_KINDS: ReadonlySet<string> = new Set<RealtimeEntityKind>([
  "order",
  "reservation",
  "service_request",
  "notification",
  "inventory",
])

export function isRealtimeEventType(value: unknown): value is RealtimeEventType {
  return typeof value === "string" && EVENT_TYPE_SET.has(value)
}

export function isRealtimeEntityKind(
  value: unknown,
): value is RealtimeEntityKind {
  return typeof value === "string" && ENTITY_KINDS.has(value)
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value)
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === "string" && value.length > 0
}

/**
 * Parse a raw WebSocket message into an event envelope. Returns null for
 * anything that is not a complete, well-formed envelope — including the
 * transport-only `realtime.connected`/`pong` messages, which callers handle
 * before reaching this function.
 */
export function parseEnvelope(input: unknown): RealtimeEnvelope | null {
  let value = input
  if (typeof input === "string") {
    try {
      value = JSON.parse(input)
    } catch {
      return null
    }
  }

  if (!isRecord(value)) return null

  const { id, type, organizationId, branchId, entity, payload, timestamp } =
    value

  if (!isNonEmptyString(id)) return null
  if (!isRealtimeEventType(type)) return null
  if (!isNonEmptyString(organizationId)) return null
  if (branchId !== undefined && typeof branchId !== "string") return null
  if (!isRecord(entity)) return null
  if (!isRealtimeEntityKind(entity.kind)) return null
  if (!isNonEmptyString(entity.id)) return null
  if (!isRecord(payload)) return null
  if (
    typeof timestamp !== "string" ||
    Number.isNaN(Date.parse(timestamp))
  ) {
    return null
  }

  return {
    id,
    type,
    organizationId,
    ...(typeof branchId === "string" ? { branchId } : {}),
    entity: { kind: entity.kind, id: entity.id },
    payload,
    timestamp,
  }
}

function stripTrailingSlashes(value: string): string {
  return value.replace(/\/+$/, "")
}

function normalizeWsPath(wsPath: string): string {
  const trimmed = wsPath.trim() || REALTIME_WS_PATH
  return trimmed.startsWith("/") ? trimmed : "/" + trimmed
}

/**
 * Resolve the WebSocket base URL.
 *
 * - `NEXT_PUBLIC_REALTIME_WS_URL` wins when set (full `ws://`/`wss://` base).
 * - Local development (`localhost`, `*.localhost`) talks to the API on :4000.
 * - Every other host uses `wss://` on the same hostname, assuming production
 *   terminates TLS and reverse-proxies `/api/v1/realtime/ws`.
 *
 * The ticket path returned by the API is appended to the base.
 */
export function deriveWsUrl(input: {
  hostname: string
  wsPath: string
  envBase?: string | null
}): string {
  const envBase = input.envBase?.trim()
  const base = envBase
    ? stripTrailingSlashes(envBase)
    : defaultWsBase(input.hostname)
  return base + normalizeWsPath(input.wsPath)
}

function defaultWsBase(hostname: string): string {
  const normalized = hostname.toLowerCase()
  if (normalized === "localhost" || normalized.endsWith(".localhost")) {
    return "ws://" + hostname + ":4000"
  }
  return "wss://" + hostname
}

export type BackoffOptions = {
  baseMs?: number
  capMs?: number
  random?: () => number
}

/**
 * Exponential backoff with 50–100% jitter: `min(cap, base * 2^attempt)`
 * scaled by a random factor. The lower half avoids a thundering herd while
 * keeping reconnect latency predictable.
 */
export function backoffDelay(
  attempt: number,
  options: BackoffOptions = {},
): number {
  const baseMs = options.baseMs ?? 1_000
  const capMs = options.capMs ?? 30_000
  const random = options.random ?? Math.random
  const safeAttempt = Math.max(0, Math.floor(attempt))
  const exponential = Math.min(capMs, baseMs * 2 ** safeAttempt)
  const jitter = 0.5 + Math.max(0, Math.min(1, random())) * 0.5
  return Math.round(exponential * jitter)
}

export type QueryKeyPrefix = readonly unknown[]

/*
 * Event → query-key prefix mapping.
 *
 * Prefixes must match the real queryKey roots used by each query module:
 *   admin orders/detail   ["admin", "orders", ...]
 *   admin KDS             ["admin", "kds", "tickets"]
 *   kitchen tickets       ["kitchen", "tickets"]
 *   manager orders/detail ["manager", "orders", ...] / ["manager", "order", id]
 *   manager floor         ["manager", "floor"]
 *   manager payments      ["manager", "payments"]
 *   waiter floor/table    ["waiter", "floor"] / ["waiter", "table", id]
 *   waiter session orders ["waiter", "session-orders", sessionId]
 *   waiter payments       ["waiter", "payments", orderId]
 *   admin reservations    ["admin", "reservations", ...]
 *   admin tables          ["admin", "tables"]
 *   admin/manager/waiter  ["<panel>", "service-requests", ...]
 *   staff notifications   ["staff", "notifications", ...]
 *   guest order/history   ["guest", "order", reference] / ["guest", "history", id]
 *   guest reservations    ["guest", "reservations", visitorId]
 */
const ORDER_PREFIXES: readonly QueryKeyPrefix[] = [
  ["admin", "orders"],
  ["admin", "kds"],
  ["kitchen", "tickets"],
  ["manager", "orders"],
  ["manager", "order"],
  ["manager", "floor"],
  ["manager", "payments"],
  ["waiter", "floor"],
  ["waiter", "table"],
  ["waiter", "session-orders"],
  ["waiter", "payments"],
  ["guest", "order"],
  ["guest", "history"],
]

const RESERVATION_PREFIXES: readonly QueryKeyPrefix[] = [
  ["admin", "reservations"],
  ["admin", "tables"],
  ["guest", "reservations"],
]

const SERVICE_REQUEST_PREFIXES: readonly QueryKeyPrefix[] = [
  ["admin", "service-requests"],
  ["manager", "service-requests"],
  ["waiter", "service-requests"],
]

const NOTIFICATION_PREFIXES: readonly QueryKeyPrefix[] = [
  ["staff", "notifications"],
]

const INVENTORY_PREFIXES: readonly QueryKeyPrefix[] = [["admin", "inventory"]]

export const REALTIME_EVENT_PREFIXES: Record<
  RealtimeEventType,
  readonly QueryKeyPrefix[]
> = {
  "order.created": ORDER_PREFIXES,
  "order.status_changed": ORDER_PREFIXES,
  "order.payment_status_changed": ORDER_PREFIXES,
  "delivery.updated": ORDER_PREFIXES,
  "reservation.created": RESERVATION_PREFIXES,
  "reservation.status_changed": RESERVATION_PREFIXES,
  "service_request.created": SERVICE_REQUEST_PREFIXES,
  "service_request.status_changed": SERVICE_REQUEST_PREFIXES,
  "notification.created": NOTIFICATION_PREFIXES,
  "inventory.low_stock": INVENTORY_PREFIXES,
}

export function scopeOfPrefix(prefix: QueryKeyPrefix): RealtimeScope {
  return prefix[0] === "guest" ? "guest" : "staff"
}

/**
 * Query prefixes to invalidate for an event. When `scope` is given, prefixes
 * for the other connection scope are filtered out.
 */
export function queryPrefixesForEvent(
  type: RealtimeEventType,
  scope?: RealtimeScope,
): readonly QueryKeyPrefix[] {
  const prefixes = REALTIME_EVENT_PREFIXES[type]
  if (!scope) return prefixes
  return prefixes.filter((prefix) => scopeOfPrefix(prefix) === scope)
}

function buildResyncPrefixes(): Record<RealtimeScope, readonly QueryKeyPrefix[]> {
  const byScope: Record<RealtimeScope, Map<string, QueryKeyPrefix>> = {
    staff: new Map(),
    guest: new Map(),
  }
  for (const prefixes of Object.values(REALTIME_EVENT_PREFIXES)) {
    for (const prefix of prefixes) {
      const scope = scopeOfPrefix(prefix)
      byScope[scope].set(JSON.stringify(prefix), prefix)
    }
  }
  return {
    staff: [...byScope.staff.values()],
    guest: [...byScope.guest.values()],
  }
}

const RESYNC_PREFIXES = buildResyncPrefixes()

/**
 * Every query prefix this scope's socket can affect. Used once per successful
 * reconnect to resynchronise queries whose events arrived while offline.
 */
export function resyncPrefixes(scope: RealtimeScope): readonly QueryKeyPrefix[] {
  return RESYNC_PREFIXES[scope]
}
