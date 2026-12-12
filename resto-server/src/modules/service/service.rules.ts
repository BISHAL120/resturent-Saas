/**
 * Pure guest-service rules.
 */
export type ServiceStatus = "open" | "acknowledged" | "resolved"

export function canAcknowledge(status: ServiceStatus): boolean {
  return status === "open"
}

export function canResolve(status: ServiceStatus): boolean {
  return status === "open" || status === "acknowledged"
}

export function isActive(status: ServiceStatus): boolean {
  return status !== "resolved"
}
