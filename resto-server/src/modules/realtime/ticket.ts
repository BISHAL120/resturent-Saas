/**
 * Short-lived, single-use WebSocket tickets.
 *
 * A ticket is `base64url(payload).base64url(hmac)` signed with
 * REALTIME_TICKET_SECRET, or with a domain-separated key derived from
 * BETTER_AUTH_SECRET when no dedicated secret is configured. The nonce is
 * remembered in-process until the ticket expires, so a captured ticket cannot
 * be replayed after the first successful upgrade.
 */
import { createHmac, randomBytes, timingSafeEqual } from "node:crypto"

import { env } from "@/config/env"
import { isRoleName } from "@/lib/rbac"

import type {
  GuestTicketClaims,
  RealtimeTicketClaims,
  RealtimeTicketInput,
  StaffTicketClaims,
} from "./types"
import { isRecord } from "./types"

const VERSION = 1
const NONCE_BYTES = 18

type TicketPayload = RealtimeTicketClaims & { v: number }

let cachedSecret: Buffer | null = null
const usedNonces = new Map<string, number>()

function secret(): Buffer {
  if (cachedSecret) return cachedSecret
  const configured = env().REALTIME_TICKET_SECRET.trim()
  cachedSecret = configured
    ? Buffer.from(configured, "utf8")
    : createHmac("sha256", env().BETTER_AUTH_SECRET)
        .update("resto:realtime-ticket:v1")
        .digest()
  return cachedSecret
}

function encodeBody(payload: TicketPayload): string {
  return Buffer.from(JSON.stringify(payload), "utf8").toString("base64url")
}

function signature(body: string): string {
  return createHmac("sha256", secret()).update(body).digest("base64url")
}

function safeEqual(left: string, right: string): boolean {
  const a = Buffer.from(left, "utf8")
  const b = Buffer.from(right, "utf8")
  if (a.length !== b.length) return false
  return timingSafeEqual(a, b)
}

function stringField(
  record: Record<string, unknown>,
  key: string,
): string | null {
  const value = record[key]
  return typeof value === "string" && value.length > 0 ? value : null
}

function parseClaims(payload: unknown): RealtimeTicketClaims | null {
  if (!isRecord(payload)) return null
  if (payload.v !== VERSION) return null
  if (typeof payload.exp !== "number" || !Number.isFinite(payload.exp)) {
    return null
  }

  const nonce = stringField(payload, "nonce")
  const organizationId = stringField(payload, "organizationId")
  if (!nonce || !organizationId) return null

  if (payload.kind === "staff") {
    const userId = stringField(payload, "userId")
    const memberId = stringField(payload, "memberId")
    if (!userId || !memberId) return null
    if (!Array.isArray(payload.roles)) return null
    if (!payload.roles.every((role) => isRoleName(role))) return null
    const claims: StaffTicketClaims = {
      kind: "staff",
      organizationId,
      userId,
      memberId,
      roles: payload.roles,
      nonce,
      exp: payload.exp,
    }
    return claims
  }

  if (payload.kind === "guest") {
    const orderId = stringField(payload, "orderId")
    const reference = stringField(payload, "reference")
    if (!orderId || !reference) return null
    const claims: GuestTicketClaims = {
      kind: "guest",
      organizationId,
      orderId,
      reference,
      nonce,
      exp: payload.exp,
    }
    return claims
  }

  return null
}

function pruneNonces(nowMs: number): void {
  for (const [nonce, expiresAt] of usedNonces) {
    if (expiresAt <= nowMs) usedNonces.delete(nonce)
  }
}

export function issueRealtimeTicket(
  input: RealtimeTicketInput,
  now = Date.now(),
): { ticket: string; expiresAt: Date } {
  const exp = Math.floor(now / 1000) + env().REALTIME_TICKET_TTL_SECONDS
  const payload: TicketPayload = {
    v: VERSION,
    ...input,
    nonce: randomBytes(NONCE_BYTES).toString("base64url"),
    exp,
  }
  const body = encodeBody(payload)
  return {
    ticket: body + "." + signature(body),
    expiresAt: new Date(exp * 1000),
  }
}

/** Verify signature, version, shape and expiry without consuming the nonce. */
export function verifyRealtimeTicket(
  ticket: string,
  now = Date.now(),
): RealtimeTicketClaims | null {
  if (!ticket || typeof ticket !== "string") return null
  const parts = ticket.split(".")
  if (parts.length !== 2) return null
  const [body, supplied] = parts
  if (!body || !supplied) return null
  if (!safeEqual(supplied, signature(body))) return null

  let decoded: unknown
  try {
    decoded = JSON.parse(Buffer.from(body, "base64url").toString("utf8"))
  } catch {
    return null
  }

  const claims = parseClaims(decoded)
  if (!claims) return null
  if (claims.exp * 1000 <= now) return null
  return claims
}

/**
 * Verify and atomically mark the ticket's nonce as used. A second call for the
 * same ticket returns null, which makes every connection single-use.
 */
export function consumeRealtimeTicket(
  ticket: string,
  now = Date.now(),
): RealtimeTicketClaims | null {
  const claims = verifyRealtimeTicket(ticket, now)
  if (!claims) return null
  pruneNonces(now)
  if (usedNonces.has(claims.nonce)) return null
  usedNonces.set(claims.nonce, claims.exp * 1000)
  return claims
}

/** Test helper: forget nonces and the resolved secret. */
export function resetRealtimeTicketStateForTests(): void {
  usedNonces.clear()
  cachedSecret = null
}
