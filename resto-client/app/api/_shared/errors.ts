/**
 * Typed API error hierarchy. Caught by `withApi` and converted to a fail() envelope.
 */
export class ApiError extends Error {
  readonly status: number
  readonly code: string
  readonly details: unknown

  constructor(status: number, code: string, message: string, details?: unknown) {
    super(message)
    this.name = "ApiError"
    this.status = status
    this.code = code
    this.details = details
  }
}

export class ValidationError extends ApiError {
  constructor(message = "Invalid request", details?: unknown) {
    super(400, "VALIDATION_ERROR", message, details)
    this.name = "ValidationError"
  }
}

export class UnauthorizedError extends ApiError {
  constructor(message = "Authentication required") {
    super(401, "UNAUTHORIZED", message)
    this.name = "UnauthorizedError"
  }
}

export class ForbiddenError extends ApiError {
  constructor(message = "Forbidden") {
    super(403, "FORBIDDEN", message)
    this.name = "ForbiddenError"
  }
}

export class NotFoundError extends ApiError {
  constructor(resource: string, id?: string) {
    const msg = id ? `${resource} '${id}' not found` : `${resource} not found`
    super(404, "NOT_FOUND", msg)
    this.name = "NotFoundError"
  }
}

export class ConflictError extends ApiError {
  constructor(message = "Conflict", details?: unknown) {
    super(409, "CONFLICT", message, details)
    this.name = "ConflictError"
  }
}

export class GoneError extends ApiError {
  constructor(message = "Resource is no longer available") {
    super(410, "GONE", message)
    this.name = "GoneError"
  }
}

export class RateLimitError extends ApiError {
  constructor(message = "Too many requests") {
    super(429, "RATE_LIMIT", message)
    this.name = "RateLimitError"
  }
}
