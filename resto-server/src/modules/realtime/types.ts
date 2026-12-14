/**
 * Realtime transport types shared by the ticket, hub and event layers.
 *
 * The client never supplies its own scope: rooms and payload contents are
 * derived from the signed ticket claims and from server-side event input.
 */
import type { RoleName } from "@/lib/rbac"

export type RealtimeScopeKind = "staff" | "guest"

export type StaffTicketClaims = {
  kind: "staff"
  organizationId: string
  userId: string
  memberId: string
  roles: RoleName[]
  nonce: string
  exp: number
}

export type GuestTicketClaims = {
  kind: "guest"
  organizationId: string
  orderId: string
  reference: string
  nonce: string
  exp: number
}

export type RealtimeTicketClaims = StaffTicketClaims | GuestTicketClaims

export type RealtimeTicketInput =
  | {
      kind: "staff"
      organizationId: string
      userId: string
      memberId: string
      roles: RoleName[]
    }
  | {
      kind: "guest"
      organizationId: string
      orderId: string
      reference: string
    }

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

/**
 * Every event type the server can publish. Keep this list small and limited
 * to ids/statuses already visible through the corresponding REST response.
 */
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

export type RealtimeEventInput = {
  type: RealtimeEventType
  organizationId: string
  branchId?: string | null
  entity: RealtimeEntity
  payload?: Record<string, unknown>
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

export type RealtimeConnectedMessage = {
  type: "realtime.connected"
  scope: RealtimeScopeKind
  timestamp: string
}

export function tenantRoom(organizationId: string): string {
  return "tenant:" + organizationId
}

export function orderRoom(orderId: string): string {
  return "order:" + orderId
}

/** A staff connection sees its tenant; a guest sees exactly one order. */
export function roomsForClaims(claims: RealtimeTicketClaims): string[] {
  if (claims.kind === "staff") {
    return [tenantRoom(claims.organizationId)]
  }
  return [orderRoom(claims.orderId)]
}

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value)
}
