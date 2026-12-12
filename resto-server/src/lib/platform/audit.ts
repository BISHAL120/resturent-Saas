/**
 * Audit trail and domain events are written inside the caller's transaction so
 * a business mutation and its audit record either both land or neither does.
 */
import type { Prisma } from "@prisma/client"

type Tx = Prisma.TransactionClient

export type AuditInput = {
  organizationId: string
  actorId?: string | null
  actorRole: string
  action: string
  entityType: string
  entityId: string
  before?: unknown
  after?: unknown
  requestId: string
  ipHash?: string | null
}

export async function recordAudit(tx: Tx, input: AuditInput): Promise<void> {
  await tx.auditLog.create({
    data: {
      organizationId: input.organizationId,
      actorId: input.actorId ?? null,
      actorRole: input.actorRole,
      action: input.action,
      entityType: input.entityType,
      entityId: input.entityId,
      beforeJson: (input.before ?? undefined) as Prisma.InputJsonValue | undefined,
      afterJson: (input.after ?? undefined) as Prisma.InputJsonValue | undefined,
      requestId: input.requestId,
      ipHash: input.ipHash ?? null,
    },
  })
}

export type EventInput = {
  organizationId: string
  type: string
  aggregateType: string
  aggregateId: string
  payload: unknown
}

export async function recordEvent(tx: Tx, input: EventInput): Promise<void> {
  await tx.domainEvent.create({
    data: {
      organizationId: input.organizationId,
      type: input.type,
      aggregateType: input.aggregateType,
      aggregateId: input.aggregateId,
      payload: input.payload as Prisma.InputJsonValue,
    },
  })
}
