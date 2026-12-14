/**
 * Guest service lifecycle: open → acknowledged → resolved.
 * Creation is used by the storefront (guest) and by staff on a guest's behalf.
 */
import { prisma } from "@/lib/prisma"
import { recordAudit, recordEvent } from "@/lib/platform/audit"
import type { ApiContext } from "@/lib/platform/auth"
import { AppError } from "@/lib/platform/errors"
import { notifyServiceRequest, publishNotificationCreated } from "@/modules/notifications"
import { publishRealtimeEvent } from "@/modules/realtime/events"
import {
  afterCursor,
  decodeCursor,
  encodeCursor,
  limitFrom,
} from "@/lib/platform/pagination"

import {
  createRequest,
  findRequest,
  listRequests,
  tableLabels,
  updateRequest,
  type ServiceRequestRow,
} from "./service.repository"
import { canAcknowledge, canResolve, type ServiceStatus } from "./service.rules"

export type ServiceRequestDto = {
  id: string
  type: string
  status: string
  note: string | null
  tableId: string | null
  tableLabel: string | null
  tableSessionId: string | null
  orderId: string | null
  createdAt: Date
  acknowledgedAt: Date | null
  resolvedAt: Date | null
  ageSeconds: number
}

export type ServiceRequestPage = {
  items: ServiceRequestDto[]
  nextCursor: string | null
}

function actorRole(ctx: ApiContext): string {
  return ctx.member?.roles.join(",") ?? "Guest"
}

async function toDtos(
  organizationId: string,
  rows: ServiceRequestRow[],
): Promise<ServiceRequestDto[]> {
  const tableIds = [
    ...new Set(
      rows
        .map((row) => row.tableId)
        .filter((id): id is string => Boolean(id)),
    ),
  ]
  const tables = await tableLabels(organizationId, tableIds)
  const labels = new Map(tables.map((table) => [table.id, table.label]))
  const now = Date.now()
  return rows.map((row) => ({
    id: row.id,
    type: row.type,
    status: row.status,
    note: row.note,
    tableId: row.tableId,
    tableLabel: row.tableId ? labels.get(row.tableId) ?? null : null,
    tableSessionId: row.tableSessionId,
    orderId: row.orderId,
    createdAt: row.createdAt,
    acknowledgedAt: row.acknowledgedAt,
    resolvedAt: row.resolvedAt,
    ageSeconds: Math.max(0, Math.round((now - row.createdAt.getTime()) / 1000)),
  }))
}

export async function listServiceRequests(
  ctx: ApiContext,
  filters: { status?: string; limit?: number; cursor?: string },
): Promise<ServiceRequestPage> {
  const limit = limitFrom(filters.limit)
  const cursor = decodeCursor(filters.cursor)
  const rows = await listRequests(ctx.tenant.id, filters, limit + 1, afterCursor(cursor))
  const hasMore = rows.length > limit
  const page = hasMore ? rows.slice(0, limit) : rows
  const last = page[page.length - 1]
  return {
    items: await toDtos(ctx.tenant.id, page),
    nextCursor:
      hasMore && last
        ? encodeCursor({ createdAt: last.createdAt, id: last.id })
        : null,
  }
}

export async function acknowledgeServiceRequest(
  ctx: ApiContext,
  requestId: string,
  auditRequestId: string,
): Promise<ServiceRequestDto> {
  const request = await findRequest(ctx.tenant.id, requestId)
  if (!request) throw new AppError("NOT_FOUND", "Service request not found.")
  if (!canAcknowledge(request.status as ServiceStatus)) {
    throw new AppError("STATE_CONFLICT", "This request is already acknowledged.")
  }

  await prisma.$transaction(async (tx) => {
    await updateRequest(
      ctx.tenant.id,
      requestId,
      {
        status: "acknowledged",
        acknowledgedAt: new Date(),
        acknowledgedById: ctx.user?.id ?? null,
      },
      tx,
    )
    await recordAudit(tx, {
      organizationId: ctx.tenant.id,
      actorId: ctx.user?.id ?? null,
      actorRole: actorRole(ctx),
      action: "service_request.acknowledged",
      entityType: "ServiceRequest",
      entityId: requestId,
      after: { status: "acknowledged" },
      requestId: auditRequestId,
    })
    await recordEvent(tx, {
      organizationId: ctx.tenant.id,
      type: "service_request.acknowledged",
      aggregateType: "ServiceRequest",
      aggregateId: requestId,
      payload: { type: request.type },
    })
  })

  const acknowledged = (
    await toDtos(ctx.tenant.id, [await requireRequest(ctx.tenant.id, requestId)])
  )[0]!
  publishServiceRequestStatus(ctx.tenant.id, acknowledged)
  return acknowledged
}

export async function resolveServiceRequest(
  ctx: ApiContext,
  requestId: string,
  auditRequestId: string,
): Promise<ServiceRequestDto> {
  const request = await findRequest(ctx.tenant.id, requestId)
  if (!request) throw new AppError("NOT_FOUND", "Service request not found.")
  if (!canResolve(request.status as ServiceStatus)) {
    throw new AppError("STATE_CONFLICT", "This request is already resolved.")
  }

  await prisma.$transaction(async (tx) => {
    await updateRequest(
      ctx.tenant.id,
      requestId,
      { status: "resolved", resolvedAt: new Date() },
      tx,
    )
    await recordAudit(tx, {
      organizationId: ctx.tenant.id,
      actorId: ctx.user?.id ?? null,
      actorRole: actorRole(ctx),
      action: "service_request.resolved",
      entityType: "ServiceRequest",
      entityId: requestId,
      before: { status: request.status },
      after: { status: "resolved" },
      requestId: auditRequestId,
    })
    await recordEvent(tx, {
      organizationId: ctx.tenant.id,
      type: "service_request.resolved",
      aggregateType: "ServiceRequest",
      aggregateId: requestId,
      payload: { type: request.type },
    })
  })

  const resolved = (
    await toDtos(ctx.tenant.id, [await requireRequest(ctx.tenant.id, requestId)])
  )[0]!
  publishServiceRequestStatus(ctx.tenant.id, resolved)
  return resolved
}

export async function createGuestServiceRequest(input: {
  organizationId: string
  branchId: string
  tableId?: string
  tableSessionId?: string
  orderId?: string
  type: "water" | "bill" | "assistance" | "cutlery"
  note?: string
  visitorId?: string
}): Promise<ServiceRequestDto> {
  const created = await createRequest(input)
  await notifyServiceRequest({
    organizationId: input.organizationId,
    requestId: created.id,
    requestType: input.type,
  })
  const dtos = await toDtos(input.organizationId, [created])
  const request = dtos[0]!
  publishRealtimeEvent({
    type: "service_request.created",
    organizationId: input.organizationId,
    entity: { kind: "service_request", id: request.id },
    payload: {
      requestId: request.id,
      type: request.type,
      status: request.status,
      tableId: request.tableId,
      orderId: request.orderId,
    },
  })
  void publishNotificationCreated(
    input.organizationId,
    "service:" + request.id + ":created",
    {
      type: "service_request",
      entityType: "ServiceRequest",
      entityId: request.id,
    },
  )
  return request
}

function publishServiceRequestStatus(
  organizationId: string,
  request: ServiceRequestDto,
): void {
  publishRealtimeEvent({
    type: "service_request.status_changed",
    organizationId,
    entity: { kind: "service_request", id: request.id },
    payload: { requestId: request.id, status: request.status },
  })
}

async function requireRequest(
  organizationId: string,
  requestId: string,
): Promise<ServiceRequestRow> {
  const request = await findRequest(organizationId, requestId)
  if (!request) throw new AppError("NOT_FOUND", "Service request not found.")
  return request
}
