"use client"

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"

import { apiFetch } from "@/lib/api/client"
import { usePollingInterval } from "@/lib/realtime/store"

export type StaffNotification = {
  id: string
  type: string
  title: string
  body: string | null
  entityType: string
  entityId: string
  orderId: string | null
  readAt: string | null
  createdAt: string
}

export const notificationKeys = {
  all: ["staff", "notifications"] as const,
  list: ["staff", "notifications", "list"] as const,
  count: ["staff", "notifications", "count"] as const,
}

export function useUnreadNotificationCount() {
  const interval = usePollingInterval(15_000)
  return useQuery({
    queryKey: notificationKeys.count,
    queryFn: () =>
      apiFetch<{ count: number }>("/api/v1/staff/notifications/unread-count"),
    refetchInterval: interval,
    staleTime: 0,
  })
}

export function useStaffNotifications(enabled: boolean) {
  const interval = usePollingInterval(15_000)
  return useQuery({
    queryKey: notificationKeys.list,
    queryFn: () =>
      apiFetch<StaffNotification[]>("/api/v1/staff/notifications?limit=30"),
    enabled,
    refetchInterval: enabled ? interval : false,
    staleTime: 0,
  })
}

function useInvalidate() {
  const queryClient = useQueryClient()
  return () => {
    void queryClient.invalidateQueries({ queryKey: notificationKeys.all })
  }
}

export function useMarkNotificationRead() {
  const invalidate = useInvalidate()
  return useMutation({
    mutationFn: (notificationId: string) =>
      apiFetch("/api/v1/staff/notifications/" + notificationId + "/read", {
        method: "POST",
      }),
    onSuccess: invalidate,
  })
}

export function useMarkAllNotificationsRead() {
  const invalidate = useInvalidate()
  return useMutation({
    mutationFn: () =>
      apiFetch("/api/v1/staff/notifications/read-all", { method: "POST" }),
    onSuccess: invalidate,
  })
}
