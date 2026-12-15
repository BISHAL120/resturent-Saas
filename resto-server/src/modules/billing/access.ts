/**
 * Subscription lifecycle evaluation and the server-side gate.
 *
 * Expired subscriptions never break guest ordering or storefront reads. They
 * only block staff mutations; the owner can still read every panel and reach
 * the billing endpoints to renew.
 */
import type { SubscriptionStatus } from "@prisma/client"

import { prisma } from "@/lib/prisma"

import { findLatestSubscription, type SubscriptionRow } from "./repository"
import { graceDaysFor } from "./plans"
import { addDays } from "./periods"

export type SubscriptionAccess = "full" | "grace" | "read_only" | "blocked"

export type SubscriptionAccessInfo = {
  status: SubscriptionStatus | "none"
  access: SubscriptionAccess
  planKey: string | null
  trialEndsAt: Date | null
  periodEnd: Date | null
  graceEndsAt: Date | null
  cancelledAt: Date | null
  /** True when the owner should see a renew/payment warning. */
  warning: boolean
}

type Evaluated = {
  access: SubscriptionAccess
  status: SubscriptionStatus | "none"
  graceEndsAt: Date | null
  warning: boolean
  transition: "past_due" | "expired" | null
}

export function evaluateSubscriptionAccess(
  subscription: Pick<
    SubscriptionRow,
    | "status"
    | "trialEndsAt"
    | "currentPeriodEnd"
    | "graceEndsAt"
    | "cancelledAt"
  > | null,
  now: Date,
  fallbackGraceDays: number,
): Evaluated {
  if (!subscription) {
    return {
      access: "blocked",
      status: "none",
      graceEndsAt: null,
      warning: true,
      transition: null,
    }
  }

  const { status } = subscription

  if (status === "expired") {
    return {
      access: "blocked",
      status,
      graceEndsAt: subscription.graceEndsAt,
      warning: true,
      transition: null,
    }
  }

  if (status === "trial") {
    const end = subscription.trialEndsAt ?? subscription.currentPeriodEnd
    if (!end || now.getTime() < end.getTime()) {
      return {
        access: "full",
        status,
        graceEndsAt: subscription.graceEndsAt,
        warning: false,
        transition: null,
      }
    }
    const graceEndsAt =
      subscription.graceEndsAt ?? addDays(end, fallbackGraceDays)
    if (now.getTime() <= graceEndsAt.getTime()) {
      return {
        access: "grace",
        status,
        graceEndsAt,
        warning: true,
        transition: null,
      }
    }
    return {
      access: "blocked",
      status: "expired",
      graceEndsAt,
      warning: true,
      transition: "expired",
    }
  }

  if (status === "cancelled") {
    const end = subscription.currentPeriodEnd
    if (end && now.getTime() < end.getTime()) {
      return {
        access: "full",
        status,
        graceEndsAt: subscription.graceEndsAt,
        warning: true,
        transition: null,
      }
    }
    const graceEndsAt =
      subscription.graceEndsAt ??
      (end ? addDays(end, fallbackGraceDays) : null)
    if (graceEndsAt && now.getTime() <= graceEndsAt.getTime()) {
      return {
        access: "read_only",
        status,
        graceEndsAt,
        warning: true,
        transition: null,
      }
    }
    return {
      access: "blocked",
      status: "expired",
      graceEndsAt,
      warning: true,
      transition: "expired",
    }
  }

  // active / past_due: the paid period end plus grace controls access.
  const end = subscription.currentPeriodEnd
  if (status === "active" && (!end || now.getTime() < end.getTime())) {
    return {
      access: "full",
      status,
      graceEndsAt: subscription.graceEndsAt,
      warning: false,
      transition: null,
    }
  }

  const graceEndsAt =
    subscription.graceEndsAt ??
    (end ? addDays(end, fallbackGraceDays) : null)
  if (graceEndsAt && now.getTime() <= graceEndsAt.getTime()) {
    return {
      access: "grace",
      status: "past_due",
      graceEndsAt,
      warning: true,
      transition: status === "past_due" ? null : "past_due",
    }
  }

  return {
    access: "blocked",
    status: "expired",
    graceEndsAt,
    warning: true,
    transition: "expired",
  }
}

export function isWriteBlocked(access: SubscriptionAccess): boolean {
  return access === "read_only" || access === "blocked"
}

/**
 * Read the current subscription, lazily applying period/grace expiry on read.
 * A scheduled sweep is intentionally not required: every panel request and
 * webhook re-evaluates, so a lapsed tenant cannot keep writing.
 */
export async function getSubscriptionAccess(
  organizationId: string,
  now: Date = new Date(),
): Promise<SubscriptionAccessInfo> {
  const subscription = await findLatestSubscription(organizationId)
  if (!subscription) {
    const evaluated = evaluateSubscriptionAccess(null, now, 0)
    return {
      status: evaluated.status,
      access: evaluated.access,
      planKey: null,
      trialEndsAt: null,
      periodEnd: null,
      graceEndsAt: null,
      cancelledAt: null,
      warning: evaluated.warning,
    }
  }

  const evaluated = evaluateSubscriptionAccess(
    subscription,
    now,
    graceDaysFor(subscription.planKey),
  )

  if (evaluated.transition) {
    const data: {
      status: SubscriptionStatus
      graceEndsAt?: Date
    } = { status: evaluated.transition }
    if (!subscription.graceEndsAt && evaluated.graceEndsAt) {
      data.graceEndsAt = evaluated.graceEndsAt
    }
    await prisma.subscription.updateMany({
      where: { id: subscription.id, status: subscription.status },
      data,
    })
  }

  return {
    status: evaluated.status,
    access: evaluated.access,
    planKey: subscription.planKey,
    trialEndsAt: subscription.trialEndsAt,
    periodEnd: subscription.currentPeriodEnd,
    graceEndsAt: evaluated.graceEndsAt,
    cancelledAt: subscription.cancelledAt,
    warning: evaluated.warning,
  }
}
