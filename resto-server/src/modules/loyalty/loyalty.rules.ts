/**
 * Loyalty rules (pure).
 *
 * Five completed orders earn one reward. A reward is a 10% discount on the
 * order subtotal, which reuses the same percentage discount mechanics as
 * Offer codes (see modules/offers/offers.rules.ts).
 */
import { discountFor } from "@/modules/offers/offers.rules"

export const LOYALTY_TARGET = 5
export const LOYALTY_REWARD_PERCENT = 10
export const EARN_REASON = "order_completed"
export const REDEEM_REASON = "reward_redeemed"

export type LoyaltyStatus = {
  visitorId: string
  known: boolean
  stamps: number
  target: number
  rewardsAvailable: number
  canRedeem: boolean
  rewardPercent: number
  lifetimeEarned: number
}

export function rewardsAvailable(stamps: number): number {
  if (stamps <= 0) return 0
  return Math.floor(stamps / LOYALTY_TARGET)
}

export function canRedeem(stamps: number): boolean {
  return stamps >= LOYALTY_TARGET
}

export function rewardDiscountMinor(subtotalMinor: number): number {
  return discountFor("percent", LOYALTY_REWARD_PERCENT, subtotalMinor)
}
