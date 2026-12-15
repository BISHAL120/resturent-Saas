"use client"

/**
 * Admin-wide subscription notice. Billing stays reachable while access is in
 * grace, read-only or blocked; this banner never blocks navigation.
 */
import Link from "next/link"
import { usePathname } from "next/navigation"

import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"

import { formatBillingDate, subscriptionNotice } from "./billing-format"
import { useBillingOverview } from "./queries/billing"

export function SubscriptionBanner() {
  const pathname = usePathname()
  const query = useBillingOverview()
  const notice = subscriptionNotice(query.data)

  if (!notice) return null
  if (pathname === "/admin/billing" || pathname.startsWith("/admin/billing/")) {
    return null
  }

  return (
    <div
      className={cn(
        "mb-5 flex flex-wrap items-start justify-between gap-3 rounded-2xl border px-4 py-3 text-sm",
        notice.tone === "error"
          ? "border-destructive/30 bg-destructive/5 text-destructive"
          : notice.tone === "warning"
            ? "border-amber-500/30 bg-amber-500/5 text-amber-700"
            : "border-border bg-muted/40 text-foreground"
      )}
    >
      <div>
        <p className="font-semibold">{notice.title}</p>
        <p className="mt-0.5 text-xs opacity-80">
          {notice.description}
          {notice.date ? " Ends " + formatBillingDate(notice.date) + "." : ""}
        </p>
      </div>
      <Button variant="outline" size="sm" className="rounded-lg" asChild>
        <Link href="/admin/billing">Open billing</Link>
      </Button>
    </div>
  )
}
