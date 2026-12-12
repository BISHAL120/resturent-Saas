import type { AuthRequirement } from "@/lib/platform/auth"
import type { ErrorCode } from "@/lib/platform/errors"

export type HttpMethod = "GET" | "POST" | "PATCH" | "PUT" | "DELETE"

export type SafeParseResult<T> =
  | { success: true; data: T }
  | {
      success: false
      error: { issues: ReadonlyArray<{ path: ReadonlyArray<PropertyKey>; message: string }> }
    }

export type SchemaLike<T> = { safeParse: (value: unknown) => SafeParseResult<T> }

export type Contract<TBody = unknown, TQuery = unknown, TParams = unknown> = {
  method: HttpMethod
  path: string
  summary: string
  auth: AuthRequirement
  body?: SchemaLike<TBody>
  query?: SchemaLike<TQuery>
  params?: SchemaLike<TParams>
  successStatus?: number
  rateLimit?: { limit: number; windowMs: number }
  errors?: readonly ErrorCode[]
  doc?: {
    body?: unknown
    success?: unknown
    headers?: Record<string, string>
  }
}
