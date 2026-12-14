/**
 * Table QR token contracts. Admin routes manage a table's printed code; the
 * public route resolves a scanned token for the tenant that owns it.
 */
import { z } from "zod"

const adminAuth = { kind: "roles", roles: ["Admin"] } as const
const guestAuth = { kind: "guest" } as const

/**
 * Contracts are imported by the docs generator before env validation runs, so
 * read the public limit directly with a safe fallback instead of `env()`.
 */
function limitFromEnv(name: string, fallback: number): number {
  const parsed = Number(process.env[name])
  return Number.isInteger(parsed) && parsed >= 1 && parsed <= 10_000
    ? parsed
    : fallback
}

const GUEST_QR_RATE_LIMIT = limitFromEnv("GUEST_QR_RATE_LIMIT", 60)

export const tableQrParams = z
  .object({ tableId: z.string().min(1).max(64) })
  .strict()

export const qrTokenParams = z
  .object({ token: z.string().min(1).max(2048) })
  .strict()

const adminErrors = [
  "UNAUTHENTICATED",
  "FORBIDDEN",
  "NOT_FOUND",
  "TENANT_NOT_FOUND",
] as const

const tableQrDocSuccess = {
  success: true,
  data: {
    tableId: "tbl_01HX",
    version: 2,
    status: "active",
    token: "base64url(payload).base64url(hmac)",
    url: "https://demo.example.com/t/base64url(payload).base64url(hmac)",
    revokedAt: null,
    ttlDays: 0,
  },
}

export const getTableQrContract = {
  method: "GET" as const,
  path: "/api/v1/admin/tables/[tableId]/qr",
  summary: "Read a table's current QR token, URL and status.",
  auth: adminAuth,
  params: tableQrParams,
  errors: adminErrors,
  doc: { success: tableQrDocSuccess },
}

export const rotateTableQrContract = {
  method: "POST" as const,
  path: "/api/v1/admin/tables/[tableId]/qr",
  summary:
    "Generate or rotate a table's QR token; previously printed codes stop resolving.",
  auth: adminAuth,
  params: tableQrParams,
  errors: adminErrors,
  doc: { success: tableQrDocSuccess },
}

export const revokeTableQrContract = {
  method: "POST" as const,
  path: "/api/v1/admin/tables/[tableId]/qr/revoke",
  summary: "Revoke the current table QR token without changing its version.",
  auth: adminAuth,
  params: tableQrParams,
  errors: adminErrors,
  doc: {
    success: {
      success: true,
      data: {
        tableId: "tbl_01HX",
        version: 2,
        status: "revoked",
        token: "base64url(payload).base64url(hmac)",
        url: "https://demo.example.com/t/base64url(payload).base64url(hmac)",
        revokedAt: "2026-01-01T12:00:00.000Z",
        ttlDays: 0,
      },
    },
  },
}

export const publicQrResolveContract = {
  method: "GET" as const,
  path: "/api/v1/public/qr/[token]",
  summary:
    "Resolve a scanned table QR token to its workspace, branch and table.",
  auth: guestAuth,
  params: qrTokenParams,
  rateLimit: { limit: GUEST_QR_RATE_LIMIT, windowMs: 60_000 },
  errors: [
    "TENANT_NOT_FOUND",
    "NOT_FOUND",
    "GONE",
    "RATE_LIMITED",
  ] as const,
  doc: {
    success: {
      success: true,
      data: {
        organization: { slug: "demo", name: "Demo Bistro" },
        branch: { id: "br_01HX", name: "Demo Bistro — Main Branch" },
        table: { id: "tbl_01HX", label: "T1", zone: "Main", seats: 2 },
      },
    },
  },
}

export const contracts = [
  getTableQrContract,
  rotateTableQrContract,
  revokeTableQrContract,
  publicQrResolveContract,
] as const
