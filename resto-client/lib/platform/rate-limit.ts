/**
 * Fixed-window rate limiter.
 *
 * In-memory by design for v1: the app runs as one Node process. Replace the
 * body with Redis (same signature) before running multiple instances; the
 * interface is the seam.
 */
type Window = { count: number; resetAt: number }

const windows = new Map<string, Window>()
const MAX_KEYS = 10_000

export type RateLimitResult = {
  ok: boolean
  remaining: number
  retryAfterSeconds: number
}

export function takeToken(
  key: string,
  limit: number,
  windowMs: number,
  now: number = Date.now(),
): RateLimitResult {
  if (windows.size > MAX_KEYS) sweep(now)

  const current = windows.get(key)
  if (!current || current.resetAt <= now) {
    windows.set(key, { count: 1, resetAt: now + windowMs })
    return { ok: true, remaining: limit - 1, retryAfterSeconds: 0 }
  }

  if (current.count >= limit) {
    return {
      ok: false,
      remaining: 0,
      retryAfterSeconds: Math.max(1, Math.ceil((current.resetAt - now) / 1000)),
    }
  }

  current.count += 1
  return { ok: true, remaining: limit - current.count, retryAfterSeconds: 0 }
}

export function resetRateLimits(): void {
  windows.clear()
}

function sweep(now: number): void {
  for (const [key, window] of windows) {
    if (window.resetAt <= now) windows.delete(key)
  }
}
