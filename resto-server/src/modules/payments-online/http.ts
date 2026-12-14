import { createHash } from "node:crypto"

export const REQUEST_TIMEOUT_MS = 10_000

export function timeoutSignal(): AbortSignal {
  return AbortSignal.timeout(REQUEST_TIMEOUT_MS)
}

export function sha256Hex(value: string | Buffer): string {
  return createHash("sha256").update(value).digest("hex")
}

export async function readJson(response: Response): Promise<unknown> {
  try {
    const text = await response.text()
    if (!text.trim()) return null
    return JSON.parse(text) as unknown
  } catch {
    return null
  }
}

/**
 * Webhook bodies arrive as raw buffers. UddoktaPay may send JSON or form data,
 * so try JSON first and fall back to URL-encoded fields.
 */
export function parseBodyObject(rawBody: Buffer): Record<string, unknown> {
  const text = rawBody.toString("utf8").trim()
  if (!text) return {}
  try {
    const parsed: unknown = JSON.parse(text)
    if (typeof parsed === "object" && parsed !== null && !Array.isArray(parsed)) {
      return parsed as Record<string, unknown>
    }
  } catch {
    // fall through to form parsing
  }
  return Object.fromEntries(new URLSearchParams(text))
}
