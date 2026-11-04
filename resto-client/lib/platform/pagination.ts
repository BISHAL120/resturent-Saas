/**
 * Keyset pagination over (createdAt, id). The cursor is opaque to clients and
 * base64url-encoded so it survives URLs without escaping.
 */
export type Cursor = { createdAt: Date; id: string }

export const DEFAULT_LIMIT = 25
export const MAX_LIMIT = 100

export function encodeCursor(cursor: Cursor): string {
  const raw = cursor.createdAt.toISOString() + "|" + cursor.id
  return Buffer.from(raw, "utf8").toString("base64url")
}

export function decodeCursor(value: string | null | undefined): Cursor | null {
  if (!value) return null
  try {
    const raw = Buffer.from(value, "base64url").toString("utf8")
    const separator = raw.indexOf("|")
    if (separator <= 0) return null
    const createdAt = new Date(raw.slice(0, separator))
    const id = raw.slice(separator + 1)
    if (!id || Number.isNaN(createdAt.getTime())) return null
    return { createdAt, id }
  } catch {
    return null
  }
}

export function limitFrom(value: unknown): number {
  const parsed = typeof value === "string" ? Number.parseInt(value, 10) : Number(value)
  if (!Number.isFinite(parsed) || parsed < 1) return DEFAULT_LIMIT
  return Math.min(Math.trunc(parsed), MAX_LIMIT)
}

/**
 * Where-clause fragment for the next page. Repositories combine it with their
 * own filters and always order by createdAt desc, id desc.
 */
export function afterCursor(cursor: Cursor | null) {
  if (!cursor) return {}
  return {
    OR: [
      { createdAt: { lt: cursor.createdAt } },
      { createdAt: cursor.createdAt, id: { lt: cursor.id } },
    ],
  }
}
