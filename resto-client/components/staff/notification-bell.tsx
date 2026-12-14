"use client"

/**
 * Staff notification bell: unread badge plus an in-app list. Records are
 * created by the API on order status changes and guest service requests.
 */
import * as React from "react"

import { Bell } from "lucide-react"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { cn } from "@/lib/utils"

import {
  useMarkAllNotificationsRead,
  useMarkNotificationRead,
  useStaffNotifications,
  useUnreadNotificationCount,
} from "./queries/notifications"

function timeLabel(value: string): string {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ""
  return new Intl.DateTimeFormat(undefined, {
    hour: "numeric",
    minute: "2-digit",
  }).format(date)
}

export function NotificationBell() {
  const [open, setOpen] = React.useState(false)
  const count = useUnreadNotificationCount()
  const list = useStaffNotifications(open)
  const markRead = useMarkNotificationRead()
  const markAll = useMarkAllNotificationsRead()

  const unread = count.data?.count ?? 0

  return (
    <>
      <button
        type="button"
        aria-label={
          unread > 0 ? "Notifications, " + unread + " unread" : "Notifications"
        }
        onClick={() => setOpen(true)}
        className="relative grid size-9 place-items-center rounded-lg border border-border bg-card text-muted-foreground transition-colors hover:text-foreground"
      >
        <Bell className="size-4" aria-hidden />
        {unread > 0 && (
          <span className="absolute -right-1 -top-1 min-w-4 rounded-full bg-destructive px-1 text-center text-[10px] font-semibold leading-4 text-white">
            {unread > 9 ? "9+" : unread}
          </span>
        )}
      </button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-h-[80vh] max-w-md overflow-hidden rounded-2xl">
          <DialogHeader>
            <DialogTitle className="flex items-center justify-between gap-3 text-[15px] font-semibold">
              <span>Notifications</span>
              <Button
                size="sm"
                variant="outline"
                className="h-7 rounded-lg text-[11px]"
                disabled={markAll.isPending || unread === 0}
                onClick={() => markAll.mutate()}
              >
                Mark all read
              </Button>
            </DialogTitle>
          </DialogHeader>

          <div className="-mx-1 max-h-[60vh] overflow-y-auto px-1">
            {list.isError ? (
              <p className="py-6 text-center text-xs text-destructive">
                {list.error instanceof Error
                  ? list.error.message
                  : "Could not load notifications."}
              </p>
            ) : list.isPending ? (
              <div className="space-y-2 py-2">
                {Array.from({ length: 3 }).map((_, index) => (
                  <div
                    key={index}
                    className="h-14 animate-pulse rounded-xl bg-muted/40"
                  />
                ))}
              </div>
            ) : (list.data?.length ?? 0) === 0 ? (
              <p className="py-8 text-center text-xs text-muted-foreground">
                No notifications yet.
              </p>
            ) : (
              <ul className="divide-y divide-border">
                {list.data?.map((notification) => (
                  <li key={notification.id}>
                    <button
                      type="button"
                      className={cn(
                        "flex w-full items-start gap-3 px-2 py-3 text-left transition-colors hover:bg-muted/40",
                        notification.readAt === null && "bg-primary/5",
                      )}
                      onClick={() => {
                        if (notification.readAt === null) {
                          markRead.mutate(notification.id)
                        }
                      }}
                    >
                      <span
                        aria-hidden
                        className={cn(
                          "mt-1.5 size-2 shrink-0 rounded-full",
                          notification.readAt === null
                            ? "bg-primary"
                            : "bg-transparent",
                        )}
                      />
                      <span className="min-w-0 flex-1">
                        <span className="block text-sm font-medium">
                          {notification.title}
                        </span>
                        {notification.body && (
                          <span className="block text-xs text-muted-foreground">
                            {notification.body}
                          </span>
                        )}
                        <span className="mt-0.5 flex items-center gap-2 text-[11px] text-muted-foreground">
                          <Badge
                            variant="secondary"
                            className="px-1.5 py-0 text-[9px] capitalize"
                          >
                            {notification.type.replace("_", " ")}
                          </Badge>
                          {timeLabel(notification.createdAt)}
                        </span>
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {markAll.isError && (
            <p className="text-xs text-destructive">
              {markAll.error instanceof Error
                ? markAll.error.message
                : "Could not update notifications."}
            </p>
          )}
        </DialogContent>
      </Dialog>
    </>
  )
}
