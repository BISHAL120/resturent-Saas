"use client"

import Link from "next/link"
import { Gift } from "lucide-react"

import { cn } from "@/lib/utils"
import { storefrontRewards } from "@/lib/mock-data/storefront"

import { SectionHeader } from "../common/ui"
import { stampsRemaining } from "@/lib/storefront/loyalty"
import { useLocale, useLoyalty } from "@/lib/storefront/state"

/** Stamp-card preview that links to the full loyalty screen. */
export function LoyaltyPreview() {
  const account = useLoyalty()
  const { t } = useLocale()
  const nextReward = storefrontRewards[0]!
  const remaining = stampsRemaining(account)
  const unlocked = remaining === 0

  return (
    <section className="space-y-2.5">
      <SectionHeader title={t("home.loyalty")} href="/store-7/loyalty" />
      <Link
        href="/store-7/loyalty"
        className="block rounded-2xl border border-[#fc8019]/25 bg-gradient-to-br from-[#fff7ed] to-[#ffedd5] p-4 dark:from-[#2a1d10] dark:to-[#241708]"
      >
        <div className="flex items-center gap-3">
          <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-[#fc8019] text-white shadow-[0_8px_18px_-8px_rgba(252,128,25,0.8)]">
            <Gift className="size-5" aria-hidden />
          </span>
          <div className="min-w-0">
            <div className="text-[15px] font-extrabold tracking-tight text-[var(--store-ink)]">
              {account.visitsCompleted} / {account.target} visits
            </div>
            <div className="truncate text-[11px] text-[#9a5a1a] dark:text-[#e0a360]">
              {unlocked
                ? `${nextReward.title} unlocked — redeem it in Loyalty`
                : `${remaining} more visit${remaining === 1 ? "" : "s"} to unlock ${nextReward.title}`}
            </div>
          </div>
        </div>
        <div className="mt-3 flex flex-wrap gap-1.5">
          {Array.from({ length: account.target }).map((_, index) => (
            <span
              key={index}
              className={cn(
                "size-5 rounded-full border-2 transition-colors",
                index < account.visitsCompleted
                  ? "border-[#fc8019] bg-[#fc8019]"
                  : "border-[#fc8019]/40 bg-white/70 dark:bg-white/10"
              )}
            />
          ))}
        </div>
      </Link>
    </section>
  )
}
