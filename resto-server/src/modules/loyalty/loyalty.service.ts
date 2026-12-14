/**
 * Loyalty service: append-only ledger keyed by order.
 */
import type { Prisma } from "@prisma/client"

import { prisma } from "@/lib/prisma"
import { AppError } from "@/lib/platform/errors"
import { findCustomerByVisitor } from "@/modules/crm"

import {
  addEarnEntry,
  addEntry,
  lifetimeEarned,
  lockCustomer,
  loyaltyBalance,
} from "./loyalty.repository"
import {
  EARN_REASON,
  LOYALTY_REWARD_PERCENT,
  LOYALTY_TARGET,
  REDEEM_REASON,
  canRedeem,
  rewardDiscountMinor,
  rewardsAvailable,
  type LoyaltyStatus,
} from "./loyalty.rules"

export async function getLoyalty(
  organizationId: string,
  visitorId: string,
): Promise<LoyaltyStatus> {
  const customer = await findCustomerByVisitor(organizationId, visitorId)
  if (!customer) {
    return {
      visitorId,
      known: false,
      stamps: 0,
      target: LOYALTY_TARGET,
      rewardsAvailable: 0,
      canRedeem: false,
      rewardPercent: LOYALTY_REWARD_PERCENT,
      lifetimeEarned: 0,
    }
  }

  const [stamps, earned] = await Promise.all([
    loyaltyBalance(prisma, organizationId, customer.id),
    lifetimeEarned(prisma, organizationId, customer.id),
  ])

  return {
    visitorId,
    known: true,
    stamps,
    target: LOYALTY_TARGET,
    rewardsAvailable: rewardsAvailable(stamps),
    canRedeem: canRedeem(stamps),
    rewardPercent: LOYALTY_REWARD_PERCENT,
    lifetimeEarned: earned,
  }
}

/** Read the balance for a quote without locking (no ledger writes). */
export async function quoteLoyaltyRedemption(
  organizationId: string,
  visitorId: string,
  subtotalMinor: number,
): Promise<{ customerId: string; discountMinor: number }> {
  const customer = await findCustomerByVisitor(organizationId, visitorId)
  if (!customer) {
    throw new AppError("VALIDATION_ERROR", "No loyalty rewards for this guest.", {
      fields: { redeemLoyalty: "Place an order first to start earning stamps." },
    })
  }

  const stamps = await loyaltyBalance(prisma, organizationId, customer.id)
  if (!canRedeem(stamps)) {
    throw new AppError("VALIDATION_ERROR", "Not enough stamps to redeem yet.", {
      fields: {
        redeemLoyalty:
          "You need " + LOYALTY_TARGET + " completed orders to claim a reward.",
      },
    })
  }

  return {
    customerId: customer.id,
    discountMinor: rewardDiscountMinor(subtotalMinor),
  }
}

/**
 * Lock the customer, re-check the balance and return the discount to apply.
 * The redemption row itself is written after the order exists.
 */
export async function reserveLoyaltyRedemption(
  tx: Prisma.TransactionClient,
  organizationId: string,
  customerId: string,
  subtotalMinor: number,
): Promise<number> {
  await lockCustomer(tx, organizationId, customerId)
  const stamps = await loyaltyBalance(tx, organizationId, customerId)
  if (!canRedeem(stamps)) {
    throw new AppError("VALIDATION_ERROR", "Not enough stamps to redeem yet.", {
      fields: {
        redeemLoyalty:
          "You need " + LOYALTY_TARGET + " completed orders to claim a reward.",
      },
    })
  }
  return rewardDiscountMinor(subtotalMinor)
}

/** Deduct the stamps once the order id exists (unique per order + reason). */
export async function redeemLoyaltyInTx(
  tx: Prisma.TransactionClient,
  input: {
    organizationId: string
    customerId: string
    orderId: string
  },
): Promise<void> {
  await addEntry(tx, {
    organizationId: input.organizationId,
    customerId: input.customerId,
    orderId: input.orderId,
    stampsDelta: -LOYALTY_TARGET,
    reason: REDEEM_REASON,
  })
}

export async function awardLoyaltyForOrderInTx(
  tx: Prisma.TransactionClient,
  organizationId: string,
  orderId: string,
  customerId: string,
): Promise<void> {
  await addEarnEntry(tx, {
    organizationId,
    customerId,
    orderId,
    reason: EARN_REASON,
  })
}

export type { LoyaltyStatus }
