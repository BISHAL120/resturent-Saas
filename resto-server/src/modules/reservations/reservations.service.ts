/**
 * Reservations: guest booking requests plus staff confirm/seat/cancel.
 *
 * Table assignment and conflict detection run inside a Serializable
 * transaction, so two guests submitting the same slot cannot both take the
 * last fitting table.
 */
import { Prisma } from "@prisma/client"

import { prisma } from "@/lib/prisma"
import { recordAudit, recordEvent } from "@/lib/platform/audit"
import type { ApiContext } from "@/lib/platform/auth"
import { AppError } from "@/lib/platform/errors"
import { notifyGuest } from "@/modules/messaging"
import { publishRealtimeEvent } from "@/modules/realtime/events"

import {
  activeReservationsForTables,
  candidateTables,
  closeSession,
  createReservation,
  createSession,
  defaultBranch,
  findOpenSession,
  findReservation,
  listGuestReservations,
  listReservations,
  otherActiveReservationsForTable,
  setTableStatus,
  updateReservation,
  type ReservationRow,
} from "./reservations.repository"
import {
  canCancel,
  canConfirm,
  canSeat,
  overlaps,
  type ReservationStatusValue,
} from "./reservations.rules"

export const DEFAULT_DURATION_MINUTES = 90
const CONFLICT_WINDOW_MINUTES = 360
const MIN_LEAD_MINUTES = 5
const MAX_LEAD_DAYS = 365

export type ReservationDto = {
  id: string
  tableId: string | null
  tableLabel: string | null
  tableZone: string | null
  partySize: number
  reservationAt: Date
  durationMinutes: number
  status: string
  note: string | null
  guestName: string
  guestPhone: string
  guestEmail: string | null
  tableSessionId: string | null
  confirmedAt: Date | null
  seatedAt: Date | null
  cancelledAt: Date | null
  cancelReason: string | null
  createdAt: Date
}

export type GuestReservationDto = {
  id: string
  tableLabel: string | null
  partySize: number
  reservationAt: Date
  durationMinutes: number
  status: string
  note: string | null
  createdAt: Date
}

function actorRole(ctx: ApiContext): string {
  return ctx.member?.roles.join(",") ?? "Guest"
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
  return runWithSerializableRetry(run)
}

/**
 * Serializable transactions protect table assignment from concurrent guests.
 * A losing writer gets P2034; retrying re-reads the committed reservation and
 * picks the next free table instead of surfacing a conflict to the guest.
 */
async function runWithSerializableRetry<T>(
  run: (tx: Prisma.TransactionClient) => Promise<T>,
  attempts = 3,
): Promise<T> {
  for (let attempt = 1; ; attempt += 1) {
    try {
      return await prisma.$transaction(run, {
        isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
      })
    } catch (error) {
      const retryable =
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === "P2034" &&
        attempt < attempts
      if (!retryable) throw error
    }
  }
}

function toDto(row: ReservationRow): ReservationDto {
  return {
    id: row.id,
    tableId: row.tableId,
    tableLabel: row.table?.label ?? null,
    tableZone: row.table?.zone ?? null,
    partySize: row.partySize,
    reservationAt: row.reservationAt,
    durationMinutes: row.durationMinutes,
    status: row.status,
    note: row.note,
    guestName: row.guestName,
    guestPhone: row.guestPhone,
    guestEmail: row.guestEmail,
    tableSessionId: row.tableSessionId,
    confirmedAt: row.confirmedAt,
    seatedAt: row.seatedAt,
    cancelledAt: row.cancelledAt,
    cancelReason: row.cancelReason,
    createdAt: row.createdAt,
  }
}

function toGuestDto(row: ReservationRow): GuestReservationDto {
  return {
    id: row.id,
    tableLabel: row.table?.label ?? null,
    partySize: row.partySize,
    reservationAt: row.reservationAt,
    durationMinutes: row.durationMinutes,
    status: row.status,
    note: row.note,
    createdAt: row.createdAt,
  }
}

function publishReservationStatus(
  organizationId: string,
  reservation: { id: string; status: string },
): void {
  publishRealtimeEvent({
    type: "reservation.status_changed",
    organizationId,
    entity: { kind: "reservation", id: reservation.id },
    payload: { reservationId: reservation.id, status: reservation.status },
  })
}

function parseReservationAt(value: string): Date {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) {
    throw new AppError("VALIDATION_ERROR", "Enter a valid reservation time.", {
      fields: { reservationAt: "Use an ISO date-time." },
    })
  }
  const now = Date.now()
  if (date.getTime() < now + MIN_LEAD_MINUTES * 60_000) {
    throw new AppError(
      "VALIDATION_ERROR",
      "Choose a time at least " + MIN_LEAD_MINUTES + " minutes from now.",
      { fields: { reservationAt: "Too soon." } },
    )
  }
  if (date.getTime() > now + MAX_LEAD_DAYS * 86_400_000) {
    throw new AppError("VALIDATION_ERROR", "Reservations open 365 days ahead.", {
      fields: { reservationAt: "Too far in the future." },
    })
  }
  return date
}

async function requireReservation(
  organizationId: string,
  reservationId: string,
): Promise<ReservationRow> {
  const row = await findReservation(organizationId, reservationId)
  if (!row) throw new AppError("NOT_FOUND", "Reservation not found.")
  return row
}

export async function createGuestReservation(
  ctx: ApiContext,
  input: {
    visitorId: string
    guestName: string
    guestPhone: string
    guestEmail?: string
    partySize: number
    reservationAt: string
    note?: string
  },
  requestId: string,
): Promise<ReservationDto> {
  const reservationAt = parseReservationAt(input.reservationAt)
  const branch = await defaultBranch(ctx.tenant.id)
  if (!branch) {
    throw new AppError(
      "STATE_CONFLICT",
      "The restaurant has no branch configured for reservations.",
    )
  }

  const from = new Date(reservationAt.getTime() - CONFLICT_WINDOW_MINUTES * 60_000)
  const to = new Date(reservationAt.getTime() + CONFLICT_WINDOW_MINUTES * 60_000)

  const reservation = await transact(async (tx) => {
    const tables = await candidateTables(
      ctx.tenant.id,
      branch.id,
      input.partySize,
      tx,
    )
    if (tables.length === 0) {
      throw new AppError(
        "STATE_CONFLICT",
        "No table is large enough for a party of " + input.partySize + ".",
      )
    }

    const active = await activeReservationsForTables(
      ctx.tenant.id,
      tables.map((table) => table.id),
      from,
      to,
      tx,
    )

    let tableId: string | null = null
    for (const table of tables) {
      const booked = active.some(
        (row) =>
          row.tableId === table.id &&
          overlaps(
            { reservationAt, durationMinutes: DEFAULT_DURATION_MINUTES },
            {
              reservationAt: row.reservationAt,
              durationMinutes: row.durationMinutes,
            },
          ),
      )
      if (!booked) {
        tableId = table.id
        break
      }
    }

    if (!tableId) {
      throw new AppError(
        "STATE_CONFLICT",
        "No table is available for that time. Please choose another slot.",
      )
    }

    const created = await createReservation(tx, {
      organizationId: ctx.tenant.id,
      branchId: branch.id,
      tableId,
      visitorId: input.visitorId,
      guestName: input.guestName,
      guestPhone: input.guestPhone,
      guestEmail: input.guestEmail,
      partySize: input.partySize,
      reservationAt,
      durationMinutes: DEFAULT_DURATION_MINUTES,
      note: input.note,
      source: "web",
    })

    await recordAudit(tx, {
      ...auditBase(ctx, requestId),
      action: "reservation.created",
      entityType: "Reservation",
      entityId: created.id,
      after: {
        reservationAt,
        partySize: input.partySize,
        tableId,
        status: "pending",
      },
    })
    await recordEvent(tx, {
      organizationId: ctx.tenant.id,
      type: "reservation.created",
      aggregateType: "Reservation",
      aggregateId: created.id,
      payload: { reservationAt, partySize: input.partySize, tableId },
    })

    return toDto(created)
  })

  publishRealtimeEvent({
    type: "reservation.created",
    organizationId: ctx.tenant.id,
    entity: { kind: "reservation", id: reservation.id },
    payload: {
      reservationId: reservation.id,
      status: reservation.status,
      partySize: reservation.partySize,
      reservationAt: reservation.reservationAt.toISOString(),
    },
  })
  void notifyGuest({
    organizationId: ctx.tenant.id,
    event: "reservation-created:" + reservation.id,
    template: "reservation_confirmation",
    reservationId: reservation.id,
    data: {
      status: reservation.status,
      reservationAt: reservation.reservationAt.toISOString(),
      partySize: reservation.partySize,
      tableLabel: reservation.tableLabel,
    },
  })
  return reservation
}

export async function listGuestReservationPage(
  ctx: ApiContext,
  visitorId: string,
  limit: number,
): Promise<GuestReservationDto[]> {
  const rows = await listGuestReservations(
    ctx.tenant.id,
    visitorId,
    Math.min(Math.max(limit, 1), 100),
  )
  return rows.map(toGuestDto)
}

export async function cancelGuestReservation(
  ctx: ApiContext,
  reservationId: string,
  visitorId: string,
  requestId: string,
): Promise<GuestReservationDto> {
  const row = await requireReservation(ctx.tenant.id, reservationId)
  if (row.visitorId !== visitorId) {
    throw new AppError("NOT_FOUND", "Reservation not found.")
  }
  if (!canCancel(row.status)) {
    throw new AppError("STATE_CONFLICT", "This reservation can no longer be cancelled.")
  }

  await transact(async (tx) => {
    await updateReservation(tx, ctx.tenant.id, reservationId, {
      status: "cancelled",
      cancelledAt: new Date(),
      cancelReason: "Cancelled by guest",
    })
    await releaseReservedTable(tx, ctx.tenant.id, row)
    await recordAudit(tx, {
      ...auditBase(ctx, requestId),
      action: "reservation.cancelled",
      entityType: "Reservation",
      entityId: reservationId,
      before: { status: row.status },
      after: { status: "cancelled", reason: "guest" },
    })
    await recordEvent(tx, {
      organizationId: ctx.tenant.id,
      type: "reservation.cancelled",
      aggregateType: "Reservation",
      aggregateId: reservationId,
      payload: { source: "guest" },
    })
  })

  const reservation = toGuestDto(
    await requireReservation(ctx.tenant.id, reservationId),
  )
  publishReservationStatus(ctx.tenant.id, reservation)
  return reservation
}

export async function listAdminReservationPage(
  ctx: ApiContext,
  filters: { status?: string; from?: string; to?: string; limit?: number },
): Promise<ReservationDto[]> {
  const { from, to } = parseRange(filters.from, filters.to)
  const take = Math.min(Math.max(filters.limit ?? 100, 1), 200)
  const rows = await listReservations(ctx.tenant.id, { status: filters.status, from, to }, take)
  return rows.map(toDto)
}

function parseRange(from?: string, to?: string) {
  const parse = (value: string | undefined, field: string) => {
    if (!value) return undefined
    const date = new Date(value)
    if (Number.isNaN(date.getTime())) {
      throw new AppError("VALIDATION_ERROR", "Enter a valid date.", {
        fields: { [field]: "Use an ISO date-time." },
      })
    }
    return date
  }
  return { from: parse(from, "from"), to: parse(to, "to") }
}

export async function confirmReservation(
  ctx: ApiContext,
  reservationId: string,
  requestId: string,
): Promise<ReservationDto> {
  const row = await requireReservation(ctx.tenant.id, reservationId)
  if (!canConfirm(row.status)) {
    throw new AppError("STATE_CONFLICT", "Only a pending reservation can be confirmed.")
  }

  await transact(async (tx) => {
    await updateReservation(tx, ctx.tenant.id, reservationId, {
      status: "confirmed",
      confirmedAt: new Date(),
    })
    if (row.tableId) {
      await tx.table.updateMany({
        where: { id: row.tableId, organizationId: ctx.tenant.id, status: "free" },
        data: { status: "reserved" },
      })
    }
    await recordAudit(tx, {
      ...auditBase(ctx, requestId),
      action: "reservation.confirmed",
      entityType: "Reservation",
      entityId: reservationId,
      before: { status: row.status },
      after: { status: "confirmed" },
    })
    await recordEvent(tx, {
      organizationId: ctx.tenant.id,
      type: "reservation.confirmed",
      aggregateType: "Reservation",
      aggregateId: reservationId,
      payload: { tableId: row.tableId },
    })
  })

  const reservation = toDto(await requireReservation(ctx.tenant.id, reservationId))
  publishReservationStatus(ctx.tenant.id, reservation)
  void notifyGuest({
    organizationId: ctx.tenant.id,
    event: "reservation-confirmed:" + reservation.id,
    template: "reservation_confirmation",
    reservationId: reservation.id,
    data: {
      status: reservation.status,
      reservationAt: reservation.reservationAt.toISOString(),
      partySize: reservation.partySize,
      tableLabel: reservation.tableLabel,
    },
  })
  return reservation
}

export async function seatReservation(
  ctx: ApiContext,
  reservationId: string,
  requestId: string,
): Promise<ReservationDto> {
  const row = await requireReservation(ctx.tenant.id, reservationId)
  if (!canSeat(row.status)) {
    throw new AppError(
      "STATE_CONFLICT",
      "Only a pending or confirmed reservation can be seated.",
    )
  }
  if (!row.tableId) {
    throw new AppError(
      "STATE_CONFLICT",
      "This reservation has no table assigned. Recreate it or reassign a table.",
    )
  }

  await transact(async (tx) => {
    const open = await findOpenSession(ctx.tenant.id, row.tableId!, tx)
    if (open) {
      throw new AppError("STATE_CONFLICT", "This table is already seated.")
    }

    const session = await createSession(
      tx,
      ctx.tenant.id,
      row.tableId!,
      row.partySize,
      ctx.user?.id ?? null,
    )
    await setTableStatus(tx, ctx.tenant.id, row.tableId!, "occupied")
    await updateReservation(tx, ctx.tenant.id, reservationId, {
      status: "seated",
      seatedAt: new Date(),
      tableSessionId: session.id,
    })
    await recordAudit(tx, {
      ...auditBase(ctx, requestId),
      action: "reservation.seated",
      entityType: "Reservation",
      entityId: reservationId,
      before: { status: row.status },
      after: { status: "seated", tableSessionId: session.id },
    })
    await recordEvent(tx, {
      organizationId: ctx.tenant.id,
      type: "reservation.seated",
      aggregateType: "Reservation",
      aggregateId: reservationId,
      payload: { tableId: row.tableId, sessionId: session.id },
    })
  })

  const reservation = toDto(await requireReservation(ctx.tenant.id, reservationId))
  publishReservationStatus(ctx.tenant.id, reservation)
  return reservation
}

export async function cancelReservation(
  ctx: ApiContext,
  reservationId: string,
  reason: string,
  requestId: string,
): Promise<ReservationDto> {
  const row = await requireReservation(ctx.tenant.id, reservationId)
  if (!canCancel(row.status)) {
    throw new AppError("STATE_CONFLICT", "This reservation can no longer be cancelled.")
  }

  await transact(async (tx) => {
    if (row.tableSessionId) {
      await closeSession(tx, ctx.tenant.id, row.tableSessionId)
      if (row.tableId) {
        await setTableStatus(tx, ctx.tenant.id, row.tableId, "free")
      }
    } else {
      await releaseReservedTable(tx, ctx.tenant.id, row)
    }

    await updateReservation(tx, ctx.tenant.id, reservationId, {
      status: "cancelled",
      cancelledAt: new Date(),
      cancelReason: reason,
    })
    await recordAudit(tx, {
      ...auditBase(ctx, requestId),
      action: "reservation.cancelled",
      entityType: "Reservation",
      entityId: reservationId,
      before: { status: row.status },
      after: { status: "cancelled", reason },
    })
    await recordEvent(tx, {
      organizationId: ctx.tenant.id,
      type: "reservation.cancelled",
      aggregateType: "Reservation",
      aggregateId: reservationId,
      payload: { reason },
    })
  })

  const reservation = toDto(await requireReservation(ctx.tenant.id, reservationId))
  publishReservationStatus(ctx.tenant.id, reservation)
  return reservation
}

/** Free a table held for this reservation when no other active booking needs it. */
async function releaseReservedTable(
  tx: Prisma.TransactionClient,
  organizationId: string,
  row: ReservationRow,
): Promise<void> {
  if (!row.tableId) return
  if (row.status === "seated") return
  const others = await otherActiveReservationsForTable(
    tx,
    organizationId,
    row.tableId,
    row.id,
  )
  if (others > 0) return
  await tx.table.updateMany({
    where: { id: row.tableId, organizationId, status: "reserved" },
    data: { status: "free" },
  })
}

export type { ReservationStatusValue }
