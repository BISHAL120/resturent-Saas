"use client"

import Link from "next/link"

import { stampsRemaining } from "@/lib/storefront/loyalty"
import { useLoyalty } from "@/lib/storefront/state"
import { cn } from "@/lib/utils"

/** Loyalty preview card (spec §19) — brand-tinted stamps card. */
export function RewardsCard() {
  const account = useLoyalty()
  const remaining = stampsRemaining(account)
  const unlocked = remaining === 0

  return (
    <section className="rounded-[16px] bg-[var(--brand-soft)] p-4.5">
      <h2 className="text-[15px] leading-5 font-semibold text-[var(--foreground)]">
        Your Rewards
      </h2>
      <p className="mt-1 text-[13px] text-[var(--store8-text-secondary)] tabular-nums">
        {account.visitsCompleted} of {account.target} visits
      </p>

      <div
        role="img"
        className="mt-3 flex flex-wrap gap-2"
        aria-label={`${account.visitsCompleted} of ${account.target} stamps collected`}
      >
        {Array.from({ length: account.target }).map((_, index) => (
          <span
            key={index}
            className={cn(
              "grid size-6 place-items-center rounded-full border-2",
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

      <p className="mt-3 text-[13px] font-medium text-[var(--foreground)]">
        {unlocked
          ? "Reward unlocked — redeem it now!"
          : `${remaining} more visit${remaining === 1 ? "" : "s"} until your free meal`}
      </p>

      <Link
        href="/store-8/rewards"
        className="mt-3.5 inline-flex h-10 items-center justify-center rounded-[10px] border border-[var(--brand)] px-4 text-[13px] font-semibold text-[var(--brand)] transition-colors hover:bg-[var(--brand)] hover:text-[var(--primary-foreground)]"
      >
        View Rewards
      </Link>
    </section>
  )
}
