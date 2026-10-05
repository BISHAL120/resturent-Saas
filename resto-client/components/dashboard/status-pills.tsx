/**
 * Order/payment status pills.
 *
 * The order state machine has 9 statuses; the payment state machine has
 * 7. We centralize the labels + tones here so every page renders them the
 * same way. Tones are based on Tailwind utility colors mapped to the
 * Elera + pastel palette.
 */
import * as React from "react"

import { cn } from "@/lib/utils"

const ORDER_TONES: Record<string, { label: string; cls: string }> = {
  draft: { label: "Draft", cls: "bg-muted text-muted-foreground" },
  submitted: {
    label: "New",
    cls: "bg-sky-100 text-sky-700 dark:bg-sky-900/40 dark:text-sky-200",
  },
  accepted: {
    label: "Accepted",
    cls: "bg-violet-100 text-violet-700 dark:bg-violet-900/40 dark:text-violet-200",
  },
  preparing: {
    label: "Preparing",
    cls: "bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-200",
  },
  ready: {
    label: "Ready",
    cls: "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-200",
  },
  served: {
    label: "Served",
    cls: "bg-emerald-200/70 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-200",
  },
  completed: {
    label: "Completed",
    cls: "bg-primary text-primary-foreground",
  },
  cancelled: {
    label: "Cancelled",
    cls: "bg-rose-100 text-rose-700 dark:bg-rose-900/40 dark:text-rose-200",
  },
  rejected: {
    label: "Rejected",
    cls: "bg-rose-100 text-rose-700 dark:bg-rose-900/40 dark:text-rose-200",
  },
}

const PAYMENT_TONES: Record<string, { label: string; cls: string }> = {
  paid: {
    label: "Paid",
    cls: "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-200",
  },
  unpaid: {
    label: "Unpaid",
    cls: "bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-200",
  },
  partially_paid: {
    label: "Part paid",
    cls: "bg-sky-100 text-sky-700 dark:bg-sky-900/40 dark:text-sky-200",
  },
  pending: {
    label: "Pending",
    cls: "bg-sky-100 text-sky-700 dark:bg-sky-900/40 dark:text-sky-200",
  },
  authorized: {
    label: "Authorized",
    cls: "bg-sky-100 text-sky-700 dark:bg-sky-900/40 dark:text-sky-200",
  },
  failed: {
    label: "Failed",
    cls: "bg-rose-100 text-rose-700 dark:bg-rose-900/40 dark:text-rose-200",
  },
  refunded: {
    label: "Refunded",
    cls: "bg-rose-100 text-rose-700 dark:bg-rose-900/40 dark:text-rose-200",
  },
  partially_refunded: {
    label: "Partial",
    cls: "bg-rose-100 text-rose-700 dark:bg-rose-900/40 dark:text-rose-200",
  },
}

export function OrderStatusPill({
  status,
  className,
}: {
  status: string
  className?: string
}) {
  const tone = ORDER_TONES[status] ?? {
    label: status,
    cls: "bg-muted text-muted-foreground",
  }
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full px-1.5 py-0.5 text-[10px] font-medium",
        tone.cls,
        className
      )}
    >
      {tone.label}
    </span>
  )
}

export function PaymentStatusPill({
  status,
  className,
}: {
  status: string
  className?: string
}) {
  const tone = PAYMENT_TONES[status] ?? {
    label: status,
    cls: "bg-muted text-muted-foreground",
  }
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full px-1.5 py-0.5 text-[10px] font-medium",
        tone.cls,
        className
      )}
    >
      {tone.label}
    </span>
  )
}

export const ORDER_TONE_MAP = ORDER_TONES
export const PAYMENT_TONE_MAP = PAYMENT_TONES
