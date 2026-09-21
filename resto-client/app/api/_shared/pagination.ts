/**
 * Cursor-based pagination helpers.
 *
 * Default shape:
 *   { cursor?: string; limit: number; skip: number }
 *
 * Use `parsePagination` from a search params object.
 */
import { z } from "zod"

import { ValidationError } from "./errors"

export const paginationSchema = z.object({
  cursor: z.string().optional(),
  limit: z.coerce.number().int().min(1).max(100).default(20),
})

export type Pagination = z.infer<typeof paginationSchema>

export type PaginatedResult<T> = {
  items: T[]
  nextCursor: string | null
}

export function parsePagination(searchParams: URLSearchParams | Record<string, string>): Pagination {
  const obj: Record<string, string> = {}
  if (searchParams instanceof URLSearchParams) {
    for (const [k, v] of searchParams.entries()) obj[k] = v
  } else {
    Object.assign(obj, searchParams)
  }
  const result = paginationSchema.safeParse(obj)
  if (!result.success) {
    throw new ValidationError("Invalid pagination params", result.error.flatten())
  }
  return result.data
}

export function buildNextCursor<T extends { id: string }>(
  items: T[],
  limit: number,
): string | null {
  if (items.length < limit) return null
  return items[items.length - 1]!.id
}
