"use client"

import * as React from "react"
import { formatDistanceToNow } from "date-fns"
import { BadgePercent, Gift, ReceiptText } from "lucide-react"

import { Button } from "@/components/ui/button"
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet"
import { cn } from "@/lib/utils"

import { notificationReadStore } from "@/lib/storefront/state"
import { useStorefrontNotifications } from "@/components/storefront/queries/storefront"

const KIND_ICON = {
  order: ReceiptText,
  offer: BadgePercent,
  loyalty: Gift,
} as const

export function NotificationsSheet({
  open,
  onOpenChange,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const notifications = useStorefrontNotifications()
  const readIds = notificationReadStore.useStore()
  const rows = notifications.data ?? []

  const isRead = (id: string, read: boolean) => read || readIds.includes(id)

  const unreadCount = rows.filter((n) => !isRead(n.id, n.read)).length

  function markAllRead() {
    notificationReadStore.set((prev) => [
      ...new Set([...prev, ...rows.map((n) => n.id)]),
    ])
  }

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="bottom"
        showCloseButton={false}
        className="store-scope flex max-h-[88dvh] flex-col gap-0 rounded-t-3xl border-t-0 p-0 pb-[env(safe-area-inset-bottom)]"
      >
        <SheetHeader className="flex-row items-center justify-between border-b border-[var(--store-divider)] px-5 pt-5 pb-4 text-left">
          <div>
            <SheetTitle className="text-[18px] font-extrabold tracking-tight text-[var(--store-ink)]">
              Notifications
            </SheetTitle>
            <SheetDescription className="text-[12px] text-[var(--store-muted)]">
              {unreadCount > 0
                ? `${unreadCount} unread update${unreadCount === 1 ? "" : "s"}`
                : "You're all caught up."}
            </SheetDescription>
          </div>
          {unreadCount > 0 && (
            <Button
              variant="ghost"
              size="sm"
              className="rounded-lg text-[11px] font-bold text-[#fc8019]"
              onClick={markAllRead}
            >
              Mark all read
            </Button>
          )}
        </SheetHeader>

        <div className="min-h-0 flex-1 overflow-y-auto px-5 py-3">
          {rows.length === 0 ? (
            <p className="py-10 text-center text-[12px] text-[var(--store-muted)]">
              Nothing here yet.
            </p>
          ) : (
            <ul className="space-y-2">
              {rows.map((row) => {
                const Icon = KIND_ICON[row.kind]
                const read = isRead(row.id, row.read)
                return (
                  <li key={row.id}>
                    <button
                      type="button"
                      onClick={() =>
                        notificationReadStore.set((prev) =>
                          prev.includes(row.id) ? prev : [...prev, row.id]
                        )
                      }
                      className={cn(
                        "flex w-full items-start gap-3 rounded-xl border p-3 text-left transition-colors",
                        read
                          ? "border-[var(--store-divider)] bg-card"
                          : "border-[#fc8019]/30 bg-[#fff1e6]/60"
                      )}
                    >
                      <span
                        className={cn(
                          "grid size-9 shrink-0 place-items-center rounded-full",
                          read
                            ? "bg-[var(--store-surface)] text-[var(--store-muted)]"
                            : "bg-[#fc8019]/15 text-[#e06d0c]"
                        )}
                        aria-hidden
                      >
                        <Icon className="size-4" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="flex items-center gap-2">
                          <span className="truncate text-[13px] font-bold text-[var(--store-ink)]">
                            {row.title}
                          </span>
                          {!read && (
                            <span
                              className="size-1.5 shrink-0 rounded-full bg-[#fc8019]"
                              aria-label="Unread"
                            />
                          )}
                        </span>
                        <span className="mt-0.5 block text-[12px] text-[var(--store-muted)]">
                          {row.body}
                        </span>
                        <span className="mt-1 block text-[10px] text-[var(--store-muted)]">
                          {formatDistanceToNow(new Date(row.createdAt), {
                            addSuffix: true,
                          })}
                        </span>
                      </span>
                    </button>
                  </li>
                )
              })}
            </ul>
          )}
        </div>
      </SheetContent>
    </Sheet>
  )
}
