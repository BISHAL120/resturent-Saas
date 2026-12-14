/**
 * Guest order tracking tokens.
 *
 * Tokens are 24 random bytes, returned once at order creation and stored only
 * as SHA-256 hex. Comparisons are constant-time.
 */
import { createHash, timingSafeEqual } from "node:crypto"

export function hashOrderToken(token: string): string {
  return createHash("sha256").update(token).digest("hex")
}

export function orderTokenMatches(
  storedHash: string | null,
  token: string | undefined,
): boolean {
  if (!storedHash || !token) return false
  const candidate = Buffer.from(hashOrderToken(token), "hex")
  const stored = Buffer.from(storedHash, "hex")
  if (candidate.length !== stored.length) return false
  return timingSafeEqual(candidate, stored)
}
