/**
 * Workspace-level plan limits and subscription status helpers.
 *
 * Prices and trial/grace configuration live in the billing module
 * (`src/modules/billing/plans.ts`). This file only keeps limits shared by
 * signup and access checks.
 */

export const TRIAL_DAYS = 14

/** Maximum number of organizations a single account may belong to. */
export const ORGANIZATION_LIMIT = 50

/** Maximum number of members in one workspace (mirrors the old plugin limit). */
export const MEMBERSHIP_LIMIT = 200

export type PlanId = "Starter" | "Growth" | "Pro"

export type Plan = {
  id: PlanId
  name: string
  priceMonthly: number
  tagline: string
  staffSeats: number | null // null = unlimited
  features: string[]
  highlighted?: boolean
}

export const PLANS: readonly Plan[] = [
  {
    id: "Starter",
    name: "Starter",
    priceMonthly: 29,
    tagline: "For a single café or food truck getting organised.",
    staffSeats: 5,
    features: ["1 location", "Up to 5 staff accounts", "All 4 role dashboards", "Custom subdomain"],
  },
  {
    id: "Growth",
    name: "Growth",
    priceMonthly: 79,
    tagline: "For busy restaurants running full service.",
    staffSeats: 25,
    highlighted: true,
    features: ["Up to 3 locations", "Up to 25 staff accounts", "Kitchen display & waiter flows", "Priority support"],
  },
  {
    id: "Pro",
    name: "Pro",
    priceMonthly: 149,
    tagline: "For groups that need scale and control.",
    staffSeats: null,
    features: ["Unlimited locations", "Unlimited staff", "Advanced reporting", "Dedicated onboarding"],
  },
]

export function getPlan(id: string | null | undefined): Plan | undefined {
  return PLANS.find((p) => p.id === id)
}

/** Statuses that keep a tenant's staff dashboards open. */
export const ACTIVE_SUBSCRIPTION_STATUSES = new Set(["trial", "active"])

/**
 * Pick the subscription that should gate access. A live `active` row wins,
 * then `trial`, then the most recent row — a newer expired/cancelled row must
 * not shadow an older usable subscription.
 */
export function pickCurrentSubscription<T extends { status: string }>(
  subscriptions: readonly T[],
): T | null {
  return (
    subscriptions.find((s) => s.status === "active") ??
    subscriptions.find((s) => s.status === "trial") ??
    subscriptions[0] ??
    null
  )
}

export function isSubscriptionActive(
  sub: {
    status: string
    trialEnd?: Date | null
    trialEndsAt?: Date | null
  } | null | undefined,
  now = new Date(),
): boolean {
  if (!sub || !ACTIVE_SUBSCRIPTION_STATUSES.has(sub.status)) return false
  const trialEnd = sub.trialEndsAt ?? sub.trialEnd
  if (sub.status === "trial" && trialEnd && trialEnd < now) return false
  return true
}
