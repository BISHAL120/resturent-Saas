/**
 * Stable API error catalogue.
 *
 * Every route returns one envelope and one of these codes. The HTTP status is
 * derived from the code so handlers never invent ad-hoc statuses.
 */
export const ERROR_CODES = [
  "VALIDATION_ERROR",
  "UNAUTHENTICATED",
  "FORBIDDEN",
  "SUBSCRIPTION_INACTIVE",
  "SUBSCRIPTION_EXPIRED",
  "TENANT_NOT_FOUND",
  "NOT_FOUND",
  "GONE",
  "STATE_CONFLICT",
  "DUPLICATE",
  "IDEMPOTENCY_CONFLICT",
  "PAYLOAD_TOO_LARGE",
  "UNSUPPORTED_MEDIA_TYPE",
  "PAYMENT_PROVIDER_UNAVAILABLE",
  "BILLING_PROVIDER_UNAVAILABLE",
  "REALTIME_DISABLED",
  "RATE_LIMITED",
  "INTERNAL",
] as const

export type ErrorCode = (typeof ERROR_CODES)[number]

const STATUS: Record<ErrorCode, number> = {
  VALIDATION_ERROR: 400,
  UNAUTHENTICATED: 401,
  FORBIDDEN: 403,
  SUBSCRIPTION_INACTIVE: 403,
  SUBSCRIPTION_EXPIRED: 403,
  TENANT_NOT_FOUND: 404,
  NOT_FOUND: 404,
  GONE: 410,
  STATE_CONFLICT: 409,
  DUPLICATE: 409,
  IDEMPOTENCY_CONFLICT: 409,
  PAYLOAD_TOO_LARGE: 413,
  UNSUPPORTED_MEDIA_TYPE: 415,
  PAYMENT_PROVIDER_UNAVAILABLE: 422,
  BILLING_PROVIDER_UNAVAILABLE: 503,
  REALTIME_DISABLED: 503,
  RATE_LIMITED: 429,
  INTERNAL: 500,
}

export type ErrorDetails = Record<string, unknown>

export class AppError extends Error {
  readonly code: ErrorCode
  readonly status: number
  readonly details: ErrorDetails | undefined

  constructor(code: ErrorCode, message: string, details?: ErrorDetails) {
    super(message)
    this.name = "AppError"
    this.code = code
    this.status = STATUS[code]
    this.details = details
  }
}

export function isAppError(value: unknown): value is AppError {
  return value instanceof AppError
}

export function statusFor(code: ErrorCode): number {
  return STATUS[code]
}
