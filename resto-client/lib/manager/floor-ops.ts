/**
 * Manager floor operations — table blocks, cleaning state and server
 * reassignment. Mock-only module state; every change records an activity
 * event so the Operations log stays truthful.
 */
import { recordManagerEvent } from "./events"

export type TableOverride = {
  status: "blocked" | "cleaning"
  reason: string | null
  at: string
}

const overrides = new Map<string, TableOverride>()
const reassignments = new Map<string, string>()

// ── Change notification (useSyncExternalStore) ───────────────────────────

const listeners = new Set<() => void>()
let version = 0

function emit(): void {
  version += 1
  for (const listener of listeners) listener()
}

export function subscribeFloorOps(listener: () => void): () => void {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

export function floorOpsVersion(): number {
  return version
}

export function getTableOverride(tableId: string): TableOverride | null {
  return overrides.get(tableId) ?? null
}

export function blockedTableIds(): string[] {
  return [...overrides.keys()]
}

export function getTableAssignee(tableId: string): string | null {
  return reassignments.get(tableId) ?? null
}

export function blockTable(input: {
  tableId: string
  tableLabel: string
  reason: string
}): TableOverride {
  const override: TableOverride = {
    status: "blocked",
    reason: input.reason.trim() || null,
    at: new Date().toISOString(),
  }
  overrides.set(input.tableId, override)
  recordManagerEvent({
    action: "table.blocked",
    entityType: "table",
    entityId: input.tableId,
    reference: input.tableLabel,
    reason: override.reason,
    detail: "Table removed from service",
  })
  emit()
  return override
}

export function unblockTable(tableId: string, tableLabel: string): void {
  overrides.delete(tableId)
  recordManagerEvent({
    action: "table.unblocked",
    entityType: "table",
    entityId: tableId,
    reference: tableLabel,
    detail: "Table returned to service",
  })
  emit()
}

export function requestCleaning(tableId: string, tableLabel: string): void {
  overrides.set(tableId, {
    status: "cleaning",
    reason: null,
    at: new Date().toISOString(),
  })
  recordManagerEvent({
    action: "table.cleaning.requested",
    entityType: "table",
    entityId: tableId,
    reference: tableLabel,
    detail: "Cleaning requested before reopening",
  })
  emit()
}

export function completeCleaning(tableId: string, tableLabel: string): void {
  overrides.delete(tableId)
  recordManagerEvent({
    action: "table.cleaning.completed",
    entityType: "table",
    entityId: tableId,
    reference: tableLabel,
    detail: "Ready to seat",
  })
  emit()
}

export function reassignTable(input: {
  tableId: string
  tableLabel: string
  assigneeId: string
  assigneeName: string
}): void {
  const previous = reassignments.get(input.tableId)
  reassignments.set(input.tableId, input.assigneeId)
  recordManagerEvent({
    action: "table.reassigned",
    entityType: "table",
    entityId: input.tableId,
    reference: input.tableLabel,
    detail: `Assigned to ${input.assigneeName}${previous ? " (reassigned)" : ""}`,
  })
  emit()
}

/** Manager-visible table state: waiter floor state + manager overrides. */
export function withManagerOverride<T extends { id: string; state: string }>(
  table: T
): T & { state: T["state"] | "blocked" | "cleaning" } {
  const override = overrides.get(table.id)
  if (!override) return table
  return { ...table, state: override.status }
}
