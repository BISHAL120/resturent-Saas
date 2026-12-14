/**
 * Table QR tokens: admin read/rotate/revoke and public resolution.
 *
 * Every table query is scoped to ctx.tenant.id. Public resolution additionally
 * requires the signed token's organizationId to equal the resolved tenant, so a
 * token printed for one workspace cannot be replayed on another workspace's
 * host.
 */
import { env } from "@/config/env"
import { prisma } from "@/lib/prisma"
import type { ApiContext } from "@/lib/platform/auth"
import { recordAudit } from "@/lib/platform/audit"
import { AppError } from "@/lib/platform/errors"
import { tenantUrl } from "@/lib/tenant/domain"

import { findBranchName, findTableQr, revokeTableQr, rotateTableQr } from "./repository"
import { issueQrToken, verifyQrToken } from "./token"

export type TableQrStatus = "active" | "revoked"

export type TableQrDto = {
  tableId: string
  version: number
  status: TableQrStatus
  token: string
  url: string
  revokedAt: Date | null
  ttlDays: number
}

export type PublicTableQrDto = {
  organization: { slug: string; name: string }
  branch: { id: string; name: string }
  table: { id: string; label: string; zone: string; seats: number }
}

type TableRow = NonNullable<Awaited<ReturnType<typeof findTableQr>>>

function actorRole(ctx: ApiContext): string {
  return ctx.member?.roles.join(",") ?? "Member"
}

function auditBase(ctx: ApiContext, requestId: string) {
  return {
    organizationId: ctx.tenant.id,
    actorId: ctx.user?.id ?? null,
    actorRole: actorRole(ctx),
    requestId,
  }
}

function currentToken(
  table: TableRow,
  organizationId: string,
  now = Date.now(),
): string {
  return issueQrToken(
    {
      organizationId,
      branchId: table.branchId,
      tableId: table.id,
      version: table.qrTokenVersion,
    },
    now,
  )
}

function toDto(
  table: TableRow,
  organizationId: string,
  slug: string,
  now = Date.now(),
): TableQrDto {
  const token = currentToken(table, organizationId, now)
  return {
    tableId: table.id,
    version: table.qrTokenVersion,
    status: table.qrRevokedAt ? "revoked" : "active",
    token,
    url: tenantUrl(slug, "/t/" + token),
    revokedAt: table.qrRevokedAt,
    ttlDays: env().QR_TOKEN_TTL_DAYS,
  }
}

export async function getTableQr(
  ctx: ApiContext,
  tableId: string,
): Promise<TableQrDto> {
  const table = await findTableQr(ctx.tenant.id, tableId)
  if (!table) throw new AppError("NOT_FOUND", "Table not found.")
  return toDto(table, ctx.tenant.id, ctx.tenant.slug)
}

export async function rotateTableQrToken(
  ctx: ApiContext,
  tableId: string,
  requestId: string,
): Promise<TableQrDto> {
  const before = await findTableQr(ctx.tenant.id, tableId)
  if (!before) throw new AppError("NOT_FOUND", "Table not found.")

  const table = await prisma.$transaction(async (tx) => {
    const rotated = await rotateTableQr(ctx.tenant.id, tableId, tx)
    if (!rotated) throw new AppError("NOT_FOUND", "Table not found.")
    await recordAudit(tx, {
      ...auditBase(ctx, requestId),
      action: "table.qr_rotated",
      entityType: "Table",
      entityId: tableId,
      before: {
        version: before.qrTokenVersion,
        revokedAt: before.qrRevokedAt,
      },
      after: { version: rotated.qrTokenVersion, revokedAt: null },
    })
    return rotated
  })

  return toDto(table, ctx.tenant.id, ctx.tenant.slug)
}

export async function revokeTableQrToken(
  ctx: ApiContext,
  tableId: string,
  requestId: string,
): Promise<TableQrDto> {
  const before = await findTableQr(ctx.tenant.id, tableId)
  if (!before) throw new AppError("NOT_FOUND", "Table not found.")

  const table = await prisma.$transaction(async (tx) => {
    const revoked = await revokeTableQr(ctx.tenant.id, tableId, new Date(), tx)
    if (!revoked) throw new AppError("NOT_FOUND", "Table not found.")
    await recordAudit(tx, {
      ...auditBase(ctx, requestId),
      action: "table.qr_revoked",
      entityType: "Table",
      entityId: tableId,
      before: { version: before.qrTokenVersion, revokedAt: before.qrRevokedAt },
      after: { version: revoked.qrTokenVersion, revokedAt: revoked.qrRevokedAt },
    })
    return revoked
  })

  return toDto(table, ctx.tenant.id, ctx.tenant.slug)
}

export async function resolveQrToken(
  ctx: ApiContext,
  token: string,
): Promise<PublicTableQrDto> {
  const claims = verifyQrToken(token)
  if (!claims || claims.organizationId !== ctx.tenant.id) {
    throw new AppError("NOT_FOUND", "QR code not found.")
  }

  const table = await findTableQr(ctx.tenant.id, claims.tableId)
  if (!table) throw new AppError("NOT_FOUND", "QR code not found.")
  if (table.qrRevokedAt) {
    throw new AppError("GONE", "This table QR code has been revoked.")
  }
  if (
    table.qrTokenVersion !== claims.version ||
    table.branchId !== claims.branchId
  ) {
    throw new AppError("GONE", "This table QR code is no longer valid.")
  }

  const branch = await findBranchName(ctx.tenant.id, table.branchId)
  if (!branch) throw new AppError("NOT_FOUND", "QR code not found.")

  return {
    organization: { slug: ctx.tenant.slug, name: ctx.tenant.name },
    branch: { id: branch.id, name: branch.name },
    table: {
      id: table.id,
      label: table.label,
      zone: table.zone,
      seats: table.seats,
    },
  }
}

/**
 * Guard guest order creation: when a QR token is supplied, it must be valid,
 * belong to the requested table in this tenant, and not be revoked or rotated.
 * Callers without a token keep the manual table-selection behaviour.
 */
export async function assertTableQrToken(
  organizationId: string,
  tableId: string,
  token: string,
): Promise<void> {
  const claims = verifyQrToken(token)
  if (!claims) {
    throw new AppError("VALIDATION_ERROR", "The table QR code is invalid.", {
      fields: { qrToken: "Scan the table QR code again." },
    })
  }
  if (claims.organizationId !== organizationId || claims.tableId !== tableId) {
    throw new AppError(
      "VALIDATION_ERROR",
      "The table QR code does not match this table.",
      { fields: { tableId: "The QR code is for a different table." } },
    )
  }

  const table = await findTableQr(organizationId, tableId)
  if (!table) throw new AppError("NOT_FOUND", "Table not found.")
  if (table.qrRevokedAt) {
    throw new AppError("GONE", "This table QR code has been revoked.")
  }
  if (
    table.qrTokenVersion !== claims.version ||
    table.branchId !== claims.branchId
  ) {
    throw new AppError("GONE", "This table QR code is no longer valid.")
  }
}
