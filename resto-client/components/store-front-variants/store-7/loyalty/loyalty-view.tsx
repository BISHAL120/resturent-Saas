"use client"

import * as React from "react"
import { Gift, Info } from "lucide-react"
import { toast } from "sonner"

import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"

import { STORE_CARD } from "../common/ui"
import { canRedeem, stampsRemaining } from "@/lib/storefront/loyalty"
import { redeemReward } from "@/lib/storefront/loyalty"
import {
  redeemLoyaltyReward,
  useLoyalty,
  useLocale,
} from "@/lib/storefront/state"
import { useStorefrontRewards } from "@/components/storefront/queries/storefront"

/** Digital loyalty card — stamps, rewards and redemption. */
export function LoyaltyView() {
  const account = useLoyalty()
  const rewards = useStorefrontRewards()
  const { t } = useLocale()
  const remaining = stampsRemaining(account)
  const unlocked = remaining === 0

  const rows = rewards.data ?? []

  function redeem(rewardId: string) {
    const reward = rows.find((r) => r.id === rewardId)
    if (!reward) return
    redeemLoyaltyReward((current) => redeemReward(current, reward))
    toast.success(
      `${reward.title} redeemed — show this to staff or apply at checkout`
    )
  }

  return (
    <div className="space-y-5">
      <header>
        <h1 className="text-[24px] font-extrabold tracking-tight text-[var(--store-ink)]">
          {t("nav.loyalty")}
        </h1>
        <p className="mt-0.5 text-[12px] text-[var(--store-muted)]">
          One stamp per visit — dine-in with a table QR or a completed order.
        </p>
      </header>

      <section className="overflow-hidden rounded-3xl bg-gradient-to-br from-[#fc8019] to-[#e8590c] p-5 text-white shadow-[0_18px_40px_-18px_rgba(252,128,25,0.9)]">
        <div className="flex items-center justify-between">
          <div>
            <div className="text-[11px] font-bold tracking-[0.12em] uppercase opacity-85">
              Digital loyalty card
            </div>
            <div className="mt-1 text-[28px] leading-none font-extrabold tabular-nums">
              {account.visitsCompleted} / {account.target}
            </div>
            <div className="mt-1 text-[12px] opacity-90">
              {unlocked
                ? "Reward unlocked — pick one below!"
                : `${remaining} more visit${remaining === 1 ? "" : "s"} to your next reward`}
            </div>
          </div>
          <span className="grid size-14 place-items-center rounded-2xl bg-white/20">
            <Gift className="size-7" aria-hidden />
          </span>
        </div>

        <div
          className="mt-4 flex flex-wrap gap-1.5"
          aria-label={`${account.visitsCompleted} of ${account.target} stamps`}
        >
          {Array.from({ length: account.target }).map((_, index) => (
            <span
              key={index}
              className={cn(
                "size-6 rounded-full border-2",
                index < account.visitsCompleted
                  ? "border-white bg-white"
                  : "border-white/50 bg-white/10"
              )}
            />
          ))}
        </div>

        {account.pendingVisit && (
          <p className="mt-3 text-[11px] font-semibold opacity-90">
            Visit in progress — it stamps once your current order completes.
          </p>
        )}
      </section>

      <section className="space-y-2.5">
        <h2 className="text-[15px] font-extrabold tracking-tight text-[var(--store-ink)]">
          Rewards
        </h2>
        <div className="space-y-2.5">
          {rows.map((reward) => {
            const check = canRedeem(account, reward)
            const redeemed = account.redeemedRewardIds.includes(reward.id)
            return (
              <div
                key={reward.id}
                className={cn(
                  STORE_CARD,
                  "flex items-center gap-3 p-3.5",
                  redeemed && "opacity-70"
                )}
              >
                <span
                  className={cn(
                    "grid size-10 shrink-0 place-items-center rounded-2xl",
                    check.ok
                      ? "bg-[#fc8019]/15 text-[#e06d0c]"
                      : "bg-[var(--store-surface)] text-[var(--store-muted)]"
                  )}
                >
                  <Gift className="size-5" aria-hidden />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="text-[13px] font-bold text-[var(--store-ink)]">
                    {reward.title}
                  </div>
                  <div className="text-[11px] text-[var(--store-muted)]">
                    {redeemed ? "Redeemed" : reward.description}
                  </div>
                </div>
                <Button
                  size="sm"
                  variant={check.ok ? "default" : "outline"}
                  className="h-9 shrink-0 rounded-xl text-[11px] font-bold"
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
        </div>
      </section>

      <section className="flex items-start gap-2.5 rounded-2xl border border-dashed border-[var(--store-divider)] p-3.5">
        <Info className="mt-0.5 size-4 shrink-0 text-[#fc8019]" aria-hidden />
        <p className="text-[11px] leading-relaxed text-[var(--store-muted)]">
          Valid visits: scanning a table QR for dine-in, or completing an online
          order. Page refreshes never count — that keeps stamps fair. Lifetime
          visits: {account.lifetimeVisits}.
        </p>
      </section>
    </div>
  )
}
