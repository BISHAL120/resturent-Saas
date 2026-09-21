/**
 * Audit log helper. Wraps Prisma write to the AuditLog table.
 *
 * Designed to never throw — audit failures must not block business logic.
 */
import type { PrismaClient } from "@prisma/client"

import type { ActorContext } from "./identity"

export type AuditEntry = {
  action: string // e.g. "orders.create", "menu.publish"
  entityType: string // e.g. "Order", "MenuItem"
  entityId?: string
  branchId?: string
  before?: unknown
  after?: unknown
  reason?: string
  ipAddress?: string
  userAgent?: string
  correlationId?: string
}

export async function writeAudit(
  prisma: PrismaClient,
  actor: ActorContext,
  entry: AuditEntry,
): Promise<void> {
  try {
    await prisma.auditLog.create({
      data: {
        actorType: actor.employeeId
          ? "employee"
          : actor.customerId
            ? "customer"
            : actor.visitorId
              ? "visitor"
              : "system",
        actorId: actor.employeeId ?? actor.customerId ?? actor.visitorId ?? undefined,
        visitorId: actor.visitorId,
        customerId: actor.customerId,
        employeeId: actor.employeeId,
        branchId: entry.branchId ?? actor.branchId,
        action: entry.action,
        entityType: entry.entityType,
        entityId: entry.entityId,
        before: (entry.before ?? undefined) as never,
        after: (entry.after ?? undefined) as never,
        reason: entry.reason,
        ipAddress: entry.ipAddress,
        userAgent: entry.userAgent,
        correlationId: entry.correlationId,
      },
    })
  } catch (err) {
    // eslint-disable-next-line no-console
    console.error("[audit] failed to write audit log:", err)
  }
}
