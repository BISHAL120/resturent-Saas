/**
 * Response envelope for all REST API endpoints.
 *
 * Every endpoint returns either:
 *   { success: true,  data: T }
 *   { success: false, error: { code, message, details? } }
 *
 * Use `ok(data, init?)` and `fail(code, message, status, details?)` helpers.
 */
import { NextResponse } from "next/server"

export type OkEnvelope<T> = {
  success: true
  data: T
}

export type ErrEnvelope = {
  success: false
  error: {
    code: string
    message: string
    details?: unknown
  }
}

export type Envelope<T> = OkEnvelope<T> | ErrEnvelope

export function ok<T>(data: T, init?: ResponseInit): Response {
  const body: OkEnvelope<T> = { success: true, data }
  return NextResponse.json(body, init)
}

export function fail(
  code: string,
  message: string,
  status: number,
  details?: unknown,
): Response {
  const body: ErrEnvelope = {
    success: false,
    error: { code, message, ...(details !== undefined && { details }) },
  }
  return NextResponse.json(body, { status })
}
