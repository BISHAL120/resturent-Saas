/**
 * Public short-reference generators (e.g. ORD-AB12CD).
 * Not cryptographically secure — only for human-readable display.
 */
import { randomBytes } from "node:crypto"

const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789" // omit easily confused chars

function randomChars(len: number): string {
  const bytes = randomBytes(len)
  let out = ""
  for (let i = 0; i < len; i++) {
    out += ALPHABET[bytes[i]! % ALPHABET.length]
  }
  return out
}

export function shortRef(prefix: string, length = 6): string {
  return `${prefix}-${randomChars(length)}`
}

export function publicToken(length = 16): string {
  return randomChars(length)
}
