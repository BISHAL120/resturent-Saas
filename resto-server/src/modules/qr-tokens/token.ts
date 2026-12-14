/**
 * Printed table QR tokens.
 *
 * A token is `base64url(payload) + "." + base64url(HMAC-SHA256(body))` signed
 * with QR_TOKEN_SECRET, or a domain-separated key derived from
 * BETTER_AUTH_SECRET when no dedicated secret is configured. The payload binds
 * one workspace, branch and table to a monotonic version so a rotated or
 * revoked table stops resolving old printed codes.
 *
 * Printed codes are long-lived by default (no `exp`). Setting
 * QR_TOKEN_TTL_DAYS to a positive value adds an `exp` claim in epoch seconds.
 */
import { createHmac, timingSafeEqual } from "node:crypto"

import { env } from "@/config/env"

export const QR_TOKEN_VERSION = 1
const KIND = "qr_table"

export type QrTokenClaims = {
  organizationId: string
  branchId: string
  tableId: string
  version: number
  issuedAt: number
}

type QrTokenPayload = QrTokenClaims & {
  v: number
  kind: string
  exp?: number
}

let cachedSecret: Buffer | null = null

function secret(): Buffer {
  if (cachedSecret) return cachedSecret
  const configured = env().QR_TOKEN_SECRET.trim()
  cachedSecret = configured
    ? Buffer.from(configured, "utf8")
    : createHmac("sha256", env().BETTER_AUTH_SECRET)
        .update("resto:qr-table-token:v1")
        .digest()
  return cachedSecret
}

function encodeBody(payload: QrTokenPayload): string {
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

function stringField(record: Record<string, unknown>, key: string): string | null {
  const value = record[key]
  return typeof value === "string" && value.length > 0 ? value : null
}

function parseClaims(payload: unknown): QrTokenClaims | null {
  if (typeof payload !== "object" || payload === null) return null
  const record = payload as Record<string, unknown>
  if (record.v !== QR_TOKEN_VERSION) return null
  if (record.kind !== KIND) return null

  const organizationId = stringField(record, "organizationId")
  const branchId = stringField(record, "branchId")
  const tableId = stringField(record, "tableId")
  if (!organizationId || !branchId || !tableId) return null

  const version = record.version
  const issuedAt = record.issuedAt
  if (typeof version !== "number" || !Number.isInteger(version) || version < 1) {
    return null
  }
  if (typeof issuedAt !== "number" || !Number.isFinite(issuedAt)) return null

  if (record.exp !== undefined) {
    if (typeof record.exp !== "number" || !Number.isFinite(record.exp)) return null
  }

  return { organizationId, branchId, tableId, version, issuedAt }
}

export function issueQrToken(
  claims: Omit<QrTokenClaims, "issuedAt">,
  now = Date.now(),
): string {
  const issuedAt = Math.floor(now / 1000)
  const ttlDays = env().QR_TOKEN_TTL_DAYS
  const payload: QrTokenPayload = {
    v: QR_TOKEN_VERSION,
    kind: KIND,
    organizationId: claims.organizationId,
    branchId: claims.branchId,
    tableId: claims.tableId,
    version: claims.version,
    issuedAt,
    ...(ttlDays > 0 ? { exp: issuedAt + ttlDays * 86_400 } : {}),
  }
  const body = encodeBody(payload)
  return body + "." + signature(body)
}

/** Verify the signature, version, shape and optional expiry. */
export function verifyQrToken(
  token: string,
  now = Date.now(),
): QrTokenClaims | null {
  if (!token || typeof token !== "string") return null
  const parts = token.split(".")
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

  const exp = (decoded as { exp?: number }).exp
  if (typeof exp === "number" && exp * 1000 <= now) return null

  return claims
}

/** Test helper: forget the resolved signing secret. */
export function resetQrTokenStateForTests(): void {
  cachedSecret = null
}
