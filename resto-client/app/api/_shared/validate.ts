/**
 * Validation helpers — parse request bodies, query params, and route params
 * against a Zod schema. Throws ValidationError on failure.
 */
import type { NextRequest } from "next/server"
import type { ZodTypeAny, z } from "zod"

import { ValidationError } from "./errors"

export async function parseJson<S extends ZodTypeAny>(
  req: NextRequest,
  schema: S,
): Promise<z.infer<S>> {
  let raw: unknown
  try {
    raw = await req.json()
  } catch {
    throw new ValidationError("Request body must be valid JSON")
  }
  const result = schema.safeParse(raw)
  if (!result.success) {
    throw new ValidationError("Request body validation failed", result.error.flatten())
  }
  return result.data
}

export function parseQuery<S extends ZodTypeAny>(
  req: NextRequest,
  schema: S,
): z.infer<S> {
  const obj: Record<string, string> = {}
  for (const [k, v] of req.nextUrl.searchParams.entries()) {
    obj[k] = v
  }
  const result = schema.safeParse(obj)
  if (!result.success) {
    throw new ValidationError("Query parameter validation failed", result.error.flatten())
  }
  return result.data
}

export async function parseParams<S extends ZodTypeAny>(
  ctx: { params: Promise<unknown> },
  schema: S,
): Promise<z.infer<S>> {
  const raw = await ctx.params
  const result = schema.safeParse(raw)
  if (!result.success) {
    throw new ValidationError("Path parameter validation failed", result.error.flatten())
  }
  return result.data
}
