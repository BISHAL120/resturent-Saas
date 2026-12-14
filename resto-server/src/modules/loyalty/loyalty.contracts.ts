/**
 * Loyalty contracts. Guests read their own stamp balance by visitorId.
 */
import { z } from "zod"

const guestAuth = { kind: "guest" } as const

export const loyaltyQuery = z.object({ visitorId: z.uuid() }).strict()

export const storefrontLoyaltyContract = {
  method: "GET" as const,
  path: "/api/v1/storefront/loyalty",
  summary: "Read loyalty stamps, progress and available rewards.",
  auth: guestAuth,
  query: loyaltyQuery,
  errors: ["TENANT_NOT_FOUND", "VALIDATION_ERROR"] as const,
  doc: {
    success: {
      success: true,
      data: {
        visitorId: "6f9b2c1e-6f6a-4f2e-9c1a-3a8c5d7e9b10",
        known: true,
        stamps: 4,
        target: 5,
        rewardsAvailable: 0,
        canRedeem: false,
        rewardPercent: 10,
        lifetimeEarned: 4,
      },
    },
  },
}

export const contracts = [storefrontLoyaltyContract] as const
