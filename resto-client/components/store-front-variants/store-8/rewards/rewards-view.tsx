"use client"

import * as React from "react"
import { Info } from "lucide-react"
import { toast } from "sonner"

import { Button } from "@/components/ui/button"
import {
  canRedeem,
  redeemReward,
  stampsRemaining,
} from "@/lib/storefront/loyalty"
import { redeemLoyaltyReward, useLoyalty } from "@/lib/storefront/state"
import { useStorefrontRewards } from "@/components/storefront/queries/storefront"
import { cn } from "@/lib/utils"

/** Rewards (spec §19) — stamp card, rewards catalog and redemption. */
export function RewardsView() {
  const account = useLoyalty()
  const rewards = useStorefrontRewards()
  const remaining = stampsRemaining(account)
  const unlocked = remaining === 0
  const rows = rewards.data ?? []

  function redeem(rewardId: string) {
    const reward = rows.find((entry) => entry.id === rewardId)
    if (!reward) return
    redeemLoyaltyReward((current) => redeemReward(current, reward))
    toast.success(`✓ ${reward.title} redeemed`)
  }

  return (
    <div className="space-y-5 pt-3">
      <header>
        <h1 className="text-[22px] leading-7 font-bold text-[var(--foreground)]">
          Rewards
        </h1>
        <p className="mt-0.5 text-[13px] text-[var(--store8-text-secondary)]">
          One stamp per visit — dine-in with a table QR or a completed order.
        </p>
      </header>

      <section className="rounded-[20px] bg-[var(--brand-soft)] p-5">
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="text-[13px] font-semibold text-[var(--brand)]">
              Your Rewards
            </div>
            <div className="mt-1 text-[28px] leading-8 font-bold text-[var(--foreground)] tabular-nums">
              {account.visitsCompleted} of {account.target} visits
            </div>
            <p className="mt-1 text-[13px] text-[var(--store8-text-secondary)]">
              {unlocked
                ? "Reward unlocked — pick one below!"
                : `${remaining} more visit${remaining === 1 ? "" : "s"} until your free meal`}
            </p>
          </div>
        </div>

        <div
          role="img"
          className="mt-4 flex flex-wrap gap-2"
          aria-label={`${account.visitsCompleted} of ${account.target} stamps collected`}
        >
          {Array.from({ length: account.target }).map((_, index) => (
            <span
              key={index}
              className={cn(
                "grid size-7 place-items-center rounded-full border-2",
                index < account.visitsCompleted
                  ? "border-[var(--brand)] bg-[var(--brand)]"
                  : "border-[var(--border)] bg-white"
              )}
            >
              {index < account.visitsCompleted && (
                <span className="size-2 rounded-full bg-white" aria-hidden />
              )}
            </span>
          ))}
        </div>

        {account.pendingVisit && (
          <p className="mt-3 text-[12px] font-medium text-[var(--brand)]">
            Visit in progress — it stamps once your current order completes.
          </p>
        )}
      </section>

      <section className="space-y-2.5">
        <h2 className="text-[18px] leading-6 font-bold text-[var(--foreground)]">
          Rewards
        </h2>
        {rows.map((reward) => {
          const check = canRedeem(account, reward)
          const redeemed = account.redeemedRewardIds.includes(reward.id)
          return (
            <div
              key={reward.id}
              className={cn(
                "flex items-center gap-3.5 rounded-[16px] bg-card p-4 shadow-[0_1px_3px_rgba(0,0,0,0.05)]",
                redeemed && "opacity-70"
              )}
            >
              <span
                className={cn(
                  "grid size-11 shrink-0 place-items-center rounded-full",
                  check.ok
                    ? "bg-[var(--brand-soft)] text-[var(--brand)]"
                    : "bg-[var(--store8-surface)] text-[var(--store8-text-muted)]"
                )}
              >
                <Info className="size-5" aria-hidden />
              </span>
              <div className="min-w-0 flex-1">
                <div className="text-[14px] font-semibold text-[var(--foreground)]">
                  {reward.title}
                </div>
                <div className="text-[12px] text-[var(--store8-text-secondary)]">
                  {redeemed ? "Redeemed" : reward.description}
                </div>
              </div>
              <Button
                size="sm"
                variant={check.ok ? "default" : "outline"}
                className="h-9 shrink-0 rounded-[10px] px-3 text-[12px] font-semibold"
                disabled={!check.ok}
                onClick={() => redeem(reward.id)}
              >
                {redeemed
                  ? "Redeemed"
                  : check.ok
                    ? "Redeem"
                    : `${reward.stampsRequired} stamps`}
              </Button>
            </div>
          )
        })}
      </section>

      <p className="rounded-[14px] bg-[var(--store8-surface)] p-3.5 text-[12px] leading-4 text-[var(--store8-text-secondary)]">
        Valid visits: scanning a table QR for dine-in or completing an online
        order. Page refreshes never count — that keeps stamps fair. Lifetime
        visits: {account.lifetimeVisits}.
      </p>
    </div>
  )
}
