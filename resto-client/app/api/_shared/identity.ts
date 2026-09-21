/**
 * Identity helpers — read trusted anonymous identity from request headers.
 *
 * In this milestone we do NOT enforce authentication; clients signal their
 * anonymous visitor / visit / customer / employee context via custom headers.
 * When auth is added later these helpers will be replaced with real session
 * decoding.
 *
 * Headers used:
 *   x-visitor-id   — anonymous browser UUID (visitor.anonymousId)
 *   x-visit-id     — current visit ID
 *   x-customer-id  — known customer ID
 *   x-employee-id  — staff member ID
 *   x-branch-id    — active branch ID
 */
import type { NextRequest } from "next/server"

import { ValidationError } from "./errors"

export type ActorContext = {
  visitorId?: string
  visitId?: string
  customerId?: string
  employeeId?: string
  branchId?: string
}

export function readActor(req: NextRequest): ActorContext {
  return {
    visitorId: req.headers.get("x-visitor-id") ?? undefined,
    visitId: req.headers.get("x-visit-id") ?? undefined,
    customerId: req.headers.get("x-customer-id") ?? undefined,
    employeeId: req.headers.get("x-employee-id") ?? undefined,
    branchId: req.headers.get("x-branch-id") ?? undefined,
  }
}

export function getVisitorId(req: NextRequest): string | null {
  return req.headers.get("x-visitor-id")
}

export function getVisitId(req: NextRequest): string | null {
  return req.headers.get("x-visit-id")
}

export function getCustomerId(req: NextRequest): string | null {
  return req.headers.get("x-customer-id")
}

export function getEmployeeId(req: NextRequest): string | null {
  return req.headers.get("x-employee-id")
}

export function getBranchId(req: NextRequest): string | null {
  return req.headers.get("x-branch-id")
}

export function requireVisitor(req: NextRequest): string {
  const v = getVisitorId(req)
  if (!v) throw new ValidationError("Missing x-visitor-id header")
  return v
}

export function requireVisit(req: NextRequest): string {
  const v = getVisitId(req)
  if (!v) throw new ValidationError("Missing x-visit-id header")
  return v
}

export function requireCustomer(req: NextRequest): string {
  const c = getCustomerId(req)
  if (!c) throw new ValidationError("Missing x-customer-id header")
  return c
}

export function requireEmployee(req: NextRequest): string {
  const e = getEmployeeId(req)
  if (!e) throw new ValidationError("Missing x-employee-id header")
  return e
}

export function requireBranch(req: NextRequest): string {
  const b = getBranchId(req)
  if (!b) throw new ValidationError("Missing x-branch-id header")
  return b
}
