/**
 * Anonymous guest identity.
 *
 * A random UUID is generated on the first storefront visit and kept in
 * localStorage under a tenant-namespaced key. When storage is unavailable the
 * ID lives in memory for the rest of the page session — ordering is never
 * blocked by identity persistence.
 */

const KEY_PREFIX = "rmp-guest-visitor-v1"

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i

export type VisitorStorage = {
  getItem(key: string): string | null
  setItem(key: string, value: string): void
  removeItem(key: string): void
}

const ephemeral = new Map<string, string>()

export function visitorStorageKey(tenantSlug: string): string {
  return `${KEY_PREFIX}:${tenantSlug.trim().toLowerCase()}`
}

export function isVisitorId(value: string | null | undefined): value is string {
  return typeof value === "string" && UUID_PATTERN.test(value)
}

function defaultStorage(): VisitorStorage | null {
  try {
    if (typeof window === "undefined") return null
    return window.localStorage
  } catch {
    return null
  }
}

function newVisitorId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID()
  }

  const bytes = new Uint8Array(16)
  if (typeof crypto !== "undefined" && typeof crypto.getRandomValues === "function") {
    crypto.getRandomValues(bytes)
  } else {
    for (let index = 0; index < bytes.length; index += 1) {
      bytes[index] = Math.floor(Math.random() * 256)
    }
  }
  bytes[6] = (bytes[6]! & 0x0f) | 0x40
  bytes[8] = (bytes[8]! & 0x3f) | 0x80

  const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("")
  return [
    hex.slice(0, 8),
    hex.slice(8, 12),
    hex.slice(12, 16),
    hex.slice(16, 20),
    hex.slice(20),
  ].join("-")
}

export function readVisitorId(
  tenantSlug: string,
  storage: VisitorStorage | null = defaultStorage(),
): string | null {
  const key = visitorStorageKey(tenantSlug)
  let stored: string | null = null

  if (storage) {
    try {
      stored = storage.getItem(key)
      if (stored && !isVisitorId(stored)) {
        storage.removeItem(key)
        stored = null
      }
    } catch {
      stored = null
    }
  }

  if (isVisitorId(stored)) return stored
  return ephemeral.get(key) ?? null
}

export function ensureVisitorId(
  tenantSlug: string,
  storage: VisitorStorage | null = defaultStorage(),
  generate: () => string = newVisitorId,
): string {
  const existing = readVisitorId(tenantSlug, storage)
  if (existing) return existing

  const key = visitorStorageKey(tenantSlug)
  const visitorId = generate()
  ephemeral.set(key, visitorId)

  if (storage) {
    try {
      storage.setItem(key, visitorId)
    } catch {
      // Storage unavailable — the ephemeral ID keeps this session working.
    }
  }
  return visitorId
}

export function forgetVisitorId(
  tenantSlug: string,
  storage: VisitorStorage | null = defaultStorage(),
): void {
  ephemeral.delete(visitorStorageKey(tenantSlug))
  if (!storage) return
  try {
    storage.removeItem(visitorStorageKey(tenantSlug))
  } catch {
    // Storage unavailable.
  }
}

/** Clear the current identity and start a new anonymous one. */
export function resetVisitorId(
  tenantSlug: string,
  storage: VisitorStorage | null = defaultStorage(),
  generate: () => string = newVisitorId,
): string {
  forgetVisitorId(tenantSlug, storage)
  return ensureVisitorId(tenantSlug, storage, generate)
}
