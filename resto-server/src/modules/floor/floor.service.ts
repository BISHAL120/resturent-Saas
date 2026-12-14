/**
 * Floor service: branches, tables and seating sessions.
 *
 * Seating invariants are enforced inside Serializable transactions because two
 * waiters can tap "Seat" on the same table at the same moment.
 */
import { Prisma } from "@prisma/client"

import { prisma } from "@/lib/prisma"
import { recordAudit, recordEvent } from "@/lib/platform/audit"
import type { ApiContext } from "@/lib/platform/auth"
import { AppError } from "@/lib/platform/errors"

import {
  normalizeOpeningHours,
  normalizeSocialLinks,
  type OpeningHours,
  type SocialLinks,
} from "./branch-profile"
import {
  closeSession,
  createSession,
  createTable,
  defaultBranch,
  deleteTable,
  findBranch,
  findDefaultBranch,
  findDefaultBranchProfile,
  findOpenSession,
  findTable,
  findTableBasic,
  listBranches,
  listTables,
  moveSession,
  setTableStatus,
  updateBranch,
  updateTable,
} from "./floor.repository"
import { canSeat, canTransfer } from "./floor.rules"

export type BranchDto = {
  id: string
  name: string
  description: string | null
  address: string | null
  phone: string | null
  email: string | null
  logoUrl: string | null
  bannerUrl: string | null
  openingHours: OpeningHours
  socialLinks: SocialLinks
  timezone: string
  currency: string
  taxRateBps: number
  serviceChargeBps: number
  acceptingOrders: boolean
  etaOverrideMinutes: number | null
  deliveryEnabled: boolean
  deliveryFeeMinor: number
  deliveryFreeAboveMinor: number | null
  deliveryMinOrderMinor: number
  deliveryEtaMinutes: number | null
  notice: string | null
  noticeUntil: Date | null
}

type BranchRow = NonNullable<Awaited<ReturnType<typeof findBranch>>>

function toBranchDto(row: BranchRow): BranchDto {
  return {
    ...row,
    openingHours: normalizeOpeningHours(row.openingHours),
    socialLinks: normalizeSocialLinks(row.socialLinks),
  }
}

export type SessionDto = {
  id: string
  guestCount: number
  openedAt: Date
  openedById: string | null
}

export type TableDto = {
  id: string
  label: string
  zone: string
  seats: number
  status: string
  position: number
  session: SessionDto | null
}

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

function transact<T>(
  run: (tx: Prisma.TransactionClient) => Promise<T>,
): Promise<T> {
  return prisma.$transaction(run, {
    isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
  })
}

function toTableDto(table: {
  id: string
  label: string
  zone: string
  seats: number
  status: string
  position: number
  sessions: Array<SessionDto>
}): TableDto {
  return {
    id: table.id,
    label: table.label,
    zone: table.zone,
    seats: table.seats,
    status: table.status,
    position: table.position,
    session: table.sessions[0] ?? null,
  }
}

export async function getBranches(ctx: ApiContext): Promise<BranchDto[]> {
  const rows = await listBranches(ctx.tenant.id)
  return rows.map(toBranchDto)
}

export async function editBranch(
  ctx: ApiContext,
  branchId: string,
  input: {
    name?: string
    description?: string | null
    address?: string | null
    phone?: string | null
    email?: string | null
    logoUrl?: string | null
    bannerUrl?: string | null
    openingHours?: OpeningHours
    socialLinks?: SocialLinks
    timezone?: string
    taxRateBps?: number
    serviceChargeBps?: number
    acceptingOrders?: boolean
    etaOverrideMinutes?: number | null
    deliveryEnabled?: boolean
    deliveryFeeMinor?: number
    deliveryFreeAboveMinor?: number | null
    deliveryMinOrderMinor?: number
    deliveryEtaMinutes?: number | null
    notice?: string | null
    noticeUntil?: string | null
  },
  requestId: string,
): Promise<BranchDto> {
  const existing = await findBranch(ctx.tenant.id, branchId)
  if (!existing) throw new AppError("NOT_FOUND", "Branch not found.")

  let noticeUntil: Date | null | undefined
  if (input.noticeUntil === null) {
    noticeUntil = null
  } else if (input.noticeUntil !== undefined) {
    const parsed = new Date(input.noticeUntil)
    if (Number.isNaN(parsed.getTime())) {
      throw new AppError("VALIDATION_ERROR", "Enter a valid notice end time.", {
        fields: { noticeUntil: "Use an ISO date-time." },
      })
    }
    noticeUntil = parsed
  }

  const { openingHours, socialLinks, ...rest } = input

  return transact(async (tx) => {
    const updated = await updateBranch(ctx.tenant.id, branchId, {
      ...rest,
      noticeUntil,
      ...(openingHours !== undefined
        ? { openingHours: openingHours as Prisma.InputJsonValue }
        : {}),
      ...(socialLinks !== undefined
        ? { socialLinks: socialLinks as Prisma.InputJsonValue }
        : {}),
    })
    if (!updated) throw new AppError("NOT_FOUND", "Branch not found.")

    await recordAudit(tx, {
      ...auditBase(ctx, requestId),
      action: "branch.updated",
      entityType: "Branch",
      entityId: branchId,
      before: existing,
      after: updated,
    })
    return toBranchDto(updated)
  })
}

/** Default branch for takeaway/guest orders without a table. */
export async function defaultBranchFor(
  organizationId: string,
): Promise<{ id: string; currency: string }> {
  const branch = await defaultBranch(organizationId)
  if (!branch) {
    throw new AppError("STATE_CONFLICT", "The restaurant has no branch configured.")
  }
  return branch
}

/** Full storefront profile of the default branch. */
export async function defaultBranchProfileFor(
  organizationId: string,
): Promise<BranchDto> {
  const branch = await findDefaultBranchProfile(organizationId)
  if (!branch) {
    throw new AppError("STATE_CONFLICT", "The restaurant has no branch configured.")
  }
  return toBranchDto(branch)
}

/**
 * Guest QR flow: return the table's open session, opening one when the table is
 * free. Serializable so a re-scan cannot create two sessions.
 */
export async function ensureGuestSession(
  organizationId: string,
  tableId: string,
): Promise<{ sessionId: string; tableId: string; tableLabel: string; branchId: string }> {
  return transact(async (tx) => {
    const table = await tx.table.findFirst({
      where: { id: tableId, organizationId },
      select: { id: true, label: true, status: true, branchId: true },
    })
    if (!table) throw new AppError("NOT_FOUND", "Table not found.")

    const open = await findOpenSession(organizationId, tableId, tx)
    if (open) {
      return {
        sessionId: open.id,
        tableId: table.id,
        tableLabel: table.label,
        branchId: table.branchId,
      }
    }

    if (table.status !== "free") {
      throw new AppError("STATE_CONFLICT", "This table is not available.")
    }

    const session = await createSession(organizationId, tableId, 1, null, tx)
    await setTableStatus(organizationId, tableId, "occupied", tx)
    await recordEvent(tx, {
      organizationId,
      type: "table.seated",
      aggregateType: "Table",
      aggregateId: tableId,
      payload: { sessionId: session.id, guestCount: 1, source: "guest" },
    })
    return {
      sessionId: session.id,
      tableId: table.id,
      tableLabel: table.label,
      branchId: table.branchId,
    }
  })
}

export async function getOperations(ctx: ApiContext): Promise<BranchDto> {
  const branches = await listBranches(ctx.tenant.id)
  const branch = branches[0]
  if (!branch) throw new AppError("NOT_FOUND", "No branch configured.")
  return toBranchDto(branch)
}

export async function updateOperations(
  ctx: ApiContext,
  input: {
    acceptingOrders?: boolean
    etaOverrideMinutes?: number | null
    notice?: string | null
    noticeUntil?: string | null
  },
  requestId: string,
): Promise<BranchDto> {
  const branch = await getOperations(ctx)
  return editBranch(ctx, branch.id, input, requestId)
}

export async function getFloor(ctx: ApiContext): Promise<TableDto[]> {
  const tables = await listTables(ctx.tenant.id)
  return tables.map(toTableDto)
}

export async function getTable(
  ctx: ApiContext,
  tableId: string,
): Promise<TableDto> {
  const table = await findTable(ctx.tenant.id, tableId)
  if (!table) throw new AppError("NOT_FOUND", "Table not found.")
  return toTableDto(table)
}

export async function addTable(
  ctx: ApiContext,
  input: {
    label: string
    branchId?: string
    zone?: string
    seats: number
    position?: number
  },
  requestId: string,
): Promise<TableDto> {
  let branchId = input.branchId
  if (branchId) {
    const branch = await findBranch(ctx.tenant.id, branchId)
    if (!branch) throw new AppError("NOT_FOUND", "Branch not found.")
  } else {
    const branch = await findDefaultBranch(ctx.tenant.id)
    if (!branch) {
      throw new AppError(
        "STATE_CONFLICT",
        "Create a branch before adding tables.",
      )
    }
    branchId = branch.id
  }

  return transact(async (tx) => {
    const created = await createTable(ctx.tenant.id, { ...input, branchId })
    await recordAudit(tx, {
      ...auditBase(ctx, requestId),
      action: "table.created",
      entityType: "Table",
      entityId: created.id,
      after: created,
    })
    return { ...created, session: null }
  })
}

export async function editTable(
  ctx: ApiContext,
  tableId: string,
  input: { label?: string; zone?: string; seats?: number; position?: number },
  requestId: string,
): Promise<TableDto> {
  const existing = await findTableBasic(ctx.tenant.id, tableId)
  if (!existing) throw new AppError("NOT_FOUND", "Table not found.")

  return transact(async (tx) => {
    const updated = await updateTable(ctx.tenant.id, tableId, input)
    if (!updated) throw new AppError("NOT_FOUND", "Table not found.")

    await recordAudit(tx, {
      ...auditBase(ctx, requestId),
      action: "table.updated",
      entityType: "Table",
      entityId: tableId,
      before: existing,
      after: updated,
    })
    return { ...updated, session: null }
  })
}

export async function removeTable(
  ctx: ApiContext,
  tableId: string,
  requestId: string,
): Promise<{ deleted: true }> {
  const existing = await findTableBasic(ctx.tenant.id, tableId)
  if (!existing) throw new AppError("NOT_FOUND", "Table not found.")

  const openSession = await findOpenSession(ctx.tenant.id, tableId)
  if (openSession) {
    throw new AppError(
      "STATE_CONFLICT",
      "Clear the table's open session before deleting it.",
    )
  }

  await transact(async (tx) => {
    await deleteTable(ctx.tenant.id, tableId)
    await recordAudit(tx, {
      ...auditBase(ctx, requestId),
      action: "table.deleted",
      entityType: "Table",
      entityId: tableId,
      before: existing,
    })
  })
  return { deleted: true }
}

export async function seatTable(
  ctx: ApiContext,
  tableId: string,
  guestCount: number,
  requestId: string,
): Promise<TableDto> {
  const openedById = ctx.user?.id ?? null

  const session = await transact(async (tx) => {
    const table = await findTableBasic(ctx.tenant.id, tableId, tx)
    if (!table) throw new AppError("NOT_FOUND", "Table not found.")

    const existing = await findOpenSession(ctx.tenant.id, tableId, tx)
    if (!canSeat(table, Boolean(existing))) {
      throw new AppError(
        "STATE_CONFLICT",
        existing ? "This table is already seated." : "This table is not free.",
      )
    }

    const created = await createSession(
      ctx.tenant.id,
      tableId,
      guestCount,
      openedById,
      tx,
    )
    await setTableStatus(ctx.tenant.id, tableId, "occupied", tx)
    await recordAudit(tx, {
      ...auditBase(ctx, requestId),
      action: "table.seated",
      entityType: "Table",
      entityId: tableId,
      after: { sessionId: created.id, guestCount },
    })
    await recordEvent(tx, {
      organizationId: ctx.tenant.id,
      type: "table.seated",
      aggregateType: "Table",
      aggregateId: tableId,
      payload: { sessionId: created.id, guestCount },
    })
    return created
  })

  return getTable(ctx, tableId).then((table) => ({ ...table, session }))
}

export async function clearTable(
  ctx: ApiContext,
  tableId: string,
  requestId: string,
): Promise<TableDto> {
  await transact(async (tx) => {
    const table = await findTableBasic(ctx.tenant.id, tableId, tx)
    if (!table) throw new AppError("NOT_FOUND", "Table not found.")

    const session = await findOpenSession(ctx.tenant.id, tableId, tx)
    if (!session) {
      throw new AppError("STATE_CONFLICT", "This table has no open session.")
    }

    await closeSession(ctx.tenant.id, session.id, tx)
    await setTableStatus(ctx.tenant.id, tableId, "free", tx)
    await recordAudit(tx, {
      ...auditBase(ctx, requestId),
      action: "table.cleared",
      entityType: "Table",
      entityId: tableId,
      before: { sessionId: session.id },
    })
    await recordEvent(tx, {
      organizationId: ctx.tenant.id,
      type: "table.cleared",
      aggregateType: "Table",
      aggregateId: tableId,
      payload: { sessionId: session.id },
    })
  })

  return getTable(ctx, tableId)
}

export async function transferTable(
  ctx: ApiContext,
  tableId: string,
  toTableId: string,
  requestId: string,
): Promise<{ from: TableDto; to: TableDto }> {
  if (tableId === toTableId) {
    throw new AppError("VALIDATION_ERROR", "Choose a different table.", {
      fields: { toTableId: "Choose a different table." },
    })
  }

  await transact(async (tx) => {
    const source = await findTableBasic(ctx.tenant.id, tableId, tx)
    const target = await findTableBasic(ctx.tenant.id, toTableId, tx)
    if (!source || !target) throw new AppError("NOT_FOUND", "Table not found.")

    const sourceSession = await findOpenSession(ctx.tenant.id, tableId, tx)
    const targetSession = await findOpenSession(ctx.tenant.id, toTableId, tx)

    if (!canTransfer(source, target, Boolean(sourceSession), Boolean(targetSession))) {
      throw new AppError(
        "STATE_CONFLICT",
        "Only an occupied table can move to a free table.",
      )
    }

    if (!sourceSession) {
      throw new AppError("STATE_CONFLICT", "This table has no open session.")
    }

    await moveSession(ctx.tenant.id, sourceSession.id, toTableId, tx)
    await setTableStatus(ctx.tenant.id, toTableId, "occupied", tx)
    await setTableStatus(ctx.tenant.id, tableId, "free", tx)
    await recordAudit(tx, {
      ...auditBase(ctx, requestId),
      action: "table.transferred",
      entityType: "Table",
      entityId: sourceSession.id,
      before: { tableId },
      after: { tableId: toTableId },
    })
    await recordEvent(tx, {
      organizationId: ctx.tenant.id,
      type: "table.transferred",
      aggregateType: "TableSession",
      aggregateId: sourceSession.id,
      payload: { from: tableId, to: toTableId },
    })
  })

  return { from: await getTable(ctx, tableId), to: await getTable(ctx, toTableId) }
}