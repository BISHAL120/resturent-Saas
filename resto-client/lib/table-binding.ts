/**
 * Guest table binding.
 *
 * Scanning a table QR stores the signed token plus its resolved label in
 * sessionStorage, namespaced per tenant so a shared browser cannot carry one
 * restaurant's table into another. The token is the authority; the label is
 * only a display hint. Legacy `?table=` links store a binding without a token,
 * which keeps the previous manual selection behaviour working.
 */
import { tenantSlugFromHost } from "./tenant/domain"

const KEY_PREFIX = "rmp-guest-table-v2"

export type TableBinding = {
  tableId: string
  label: string | null
  token: string | null
}

export type BindingStorage = {
  getItem(key: string): string | null
  setItem(key: string, value: string): void
  removeItem(key: string): void
}

function defaultStorage(): BindingStorage | null {
  try {
    if (typeof window === "undefined") return null
    return window.sessionStorage
  } catch {
    return null
  }
}

export function tableBindingKey(tenantSlug: string): string {
  return `${KEY_PREFIX}:${tenantSlug.trim().toLowerCase()}`
}

export function isTableBinding(value: unknown): value is TableBinding {
  if (typeof value !== "object" || value === null) return false
  const record = value as Record<string, unknown>
  if (typeof record.tableId !== "string" || record.tableId.length === 0) {
    return false
  }
  if (record.label !== null && typeof record.label !== "string") return false
  if (record.token !== null && typeof record.token !== "string") return false
  return true
}

function normalize(value: unknown): TableBinding | null {
  if (!isTableBinding(value)) return null
  return {
    tableId: value.tableId,
    label: value.label ?? null,
    token: value.token ?? null,
  }
}

export function readTableBinding(
  tenantSlug: string,
  storage: BindingStorage | null = defaultStorage(),
): TableBinding | null {
  if (!storage) return null
  try {
    const raw = storage.getItem(tableBindingKey(tenantSlug))
    if (!raw) return null
    return normalize(JSON.parse(raw))
  } catch {
    return null
  }
}

export function saveTableBinding(
  tenantSlug: string,
  binding: TableBinding,
  storage: BindingStorage | null = defaultStorage(),
): void {
  if (!storage) return
  try {
    storage.setItem(tableBindingKey(tenantSlug), JSON.stringify(binding))
  } catch {
    // Storage unavailable — the session keeps working without the chip.
  }
}

export function clearTableBinding(
  tenantSlug: string,
  storage: BindingStorage | null = defaultStorage(),
): void {
  if (!storage) return
  try {
    storage.removeItem(tableBindingKey(tenantSlug))
  } catch {
    // Storage unavailable.
  }
}

/** The current tenant slug from the browser host, or null off-tenant. */
export function currentTenantSlug(
  host: string | null = typeof window === "undefined"
    ? null
    : window.location.host,
): string | null {
  return tenantSlugFromHost(host)
}

export type QrErrorCopy = { title: string; message: string }

/**
 * Friendly copy for a QR resolution failure. A revoked or rotated code (`GONE`)
 * and an unknown/tampered code (`NOT_FOUND`) deliberately read differently so
 * guests know whether to ask staff for a new code or check the code they used.
 */
export function qrErrorCopy(code: string): QrErrorCopy {
  if (code === "GONE") {
    return {
      title: "This table code has expired",
      message:
        "Staff have rotated or revoked this table's QR code. Ask for a new code, or continue with takeaway.",
    }
  }
  if (code === "NOT_FOUND" || code === "TENANT_NOT_FOUND") {
    return {
      title: "We couldn't find this table",
      message:
        "This QR code is not valid here. Check that you scanned the table's own code, or continue with takeaway.",
    }
  }
  if (code === "RATE_LIMITED") {
    return {
      title: "Too many scans",
      message: "Please wait a moment and scan the code again.",
    }
  }
  return {
    title: "Could not open this table",
    message:
      "Something went wrong while resolving the table code. Please try again.",
  }
}
