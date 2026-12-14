/**
 * Typed realtime events and the one publish entry point used by services.
 *
 * `publishRealtimeEvent` is a no-op when the WebSocket server is not attached
 * and never throws: a failed fan-out must never fail the mutation that caused
 * it. Call sites still publish after the database transaction commits.
 */
import { randomUUID } from "node:crypto"

import { logger } from "@/core/logging/logger"

import type { RealtimeHub } from "./hub"
import type { RealtimeEnvelope, RealtimeEventInput } from "./types"

let activeHub: RealtimeHub | null = null

/** Called by attachRealtime/closeRealtime; not part of the service API. */
export function setRealtimeHub(hub: RealtimeHub | null): void {
  activeHub = hub
}

export function getRealtimeHub(): RealtimeHub | null {
  return activeHub
}

export function publishRealtimeEvent(input: RealtimeEventInput): void {
  const hub = activeHub
  if (!hub) return

  try {
    const envelope: RealtimeEnvelope = {
      id: randomUUID(),
      type: input.type,
      organizationId: input.organizationId,
      ...(input.branchId ? { branchId: input.branchId } : {}),
      entity: input.entity,
      payload: input.payload ?? {},
      timestamp: new Date().toISOString(),
    }
    hub.publish(envelope)
  } catch (error) {
    logger.warn(
      {
        error: error instanceof Error ? error.message : String(error),
        type: input.type,
        organizationId: input.organizationId,
      },
      "realtime publish failed",
    )
  }
}
