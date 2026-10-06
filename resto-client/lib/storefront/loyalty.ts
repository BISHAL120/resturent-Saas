/**
 * Shared storefront loyalty — pure stamp-card rules.
 *
 * Demo model: one stamp per completed visit (QR dine-in or a completed
 * order). Rewards unlock at the target and redeem by spending stamps.
 */
import type {
  StorefrontLoyaltyAccount,
  StorefrontReward,
} from "@/lib/mock-data/storefront"

export function stampsRemaining(account: StorefrontLoyaltyAccount): number {
  return Math.max(0, account.target - account.visitsCompleted)
}

export function hasUnlockedReward(account: StorefrontLoyaltyAccount): boolean {
  return account.visitsCompleted >= account.target
}

export function canRedeem(
  account: StorefrontLoyaltyAccount,
  reward: StorefrontReward
): { ok: boolean; reason?: string } {
  if (account.redeemedRewardIds.includes(reward.id)) {
    return { ok: false, reason: "Already redeemed." }
  }
  if (account.visitsCompleted < reward.stampsRequired) {
    return {
      ok: false,
      reason: `${reward.stampsRequired - account.visitsCompleted} more stamp${
        reward.stampsRequired - account.visitsCompleted === 1 ? "" : "s"
      } needed.`,
    }
  }
  return { ok: true }
}

export function redeemReward(
  account: StorefrontLoyaltyAccount,
  reward: StorefrontReward
): StorefrontLoyaltyAccount {
  const check = canRedeem(account, reward)
  if (!check.ok) return account

  return {
    ...account,
    visitsCompleted: Math.max(
      0,
      account.visitsCompleted - reward.stampsRequired
    ),
    redeemedRewardIds: [...account.redeemedRewardIds, reward.id],
  }
}

/** Mark a completed visit (called when a reserved order reaches completed). */
export function completeVisit(
  account: StorefrontLoyaltyAccount
): StorefrontLoyaltyAccount {
  return {
    ...account,
    visitsCompleted: account.visitsCompleted + 1,
    lifetimeVisits: account.lifetimeVisits + 1,
    pendingVisit: false,
    reservedOrderId: null,
  }
}

/**
 * Reserve a visit when an order is placed. Only that order's completion
 * (or cancellation) may resolve the reservation — placing and abandoning
 * an order must not earn a stamp.
 */
export function reserveVisit(
  account: StorefrontLoyaltyAccount,
  orderId: string
): StorefrontLoyaltyAccount {
  return { ...account, pendingVisit: true, reservedOrderId: orderId }
}

/** Release a reservation whose order was cancelled / never completed. */
export function releaseVisit(
  account: StorefrontLoyaltyAccount
): StorefrontLoyaltyAccount {
  return { ...account, pendingVisit: false, reservedOrderId: null }
}
