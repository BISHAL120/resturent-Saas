"use client"

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"

import { apiFetch } from "@/lib/api/client"

export type AdminShift = {
  id: string
  employeeId: string
  employeeName: string
  startsAt: string
  endsAt: string
  roleTitle: string | null
  station: string | null
  zone: string | null
  notes: string | null
  status: string
  createdAt: string
}

export const shiftKeys = {
  all: ["admin", "shifts"] as const,
  list: (from: string, to: string) => ["admin", "shifts", from, to] as const,
}

export function useAdminShifts(range: { from: string; to: string }) {
  return useQuery({
    queryKey: shiftKeys.list(range.from, range.to),
    queryFn: () =>
      apiFetch<AdminShift[]>(
        "/api/v1/admin/shifts?from=" +
          encodeURIComponent(range.from) +
          "&to=" +
          encodeURIComponent(range.to),
      ),
  })
}

function useInvalidate() {
  const queryClient = useQueryClient()
  return () => {
    void queryClient.invalidateQueries({ queryKey: shiftKeys.all })
  }
}

export function useCreateShift() {
  const invalidate = useInvalidate()
  return useMutation({
    mutationFn: (input: {
      employeeId: string
      startsAt: string
      endsAt: string
      roleTitle?: string
      station?: string
      notes?: string
    }) =>
      apiFetch<AdminShift>("/api/v1/admin/shifts", {
        method: "POST",
        json: input,
      }),
    onSuccess: invalidate,
  })
}

export function useUpdateShift() {
  const invalidate = useInvalidate()
  return useMutation({
    mutationFn: (input: {
      shiftId: string
      startsAt?: string
      endsAt?: string
      roleTitle?: string | null
      station?: string | null
      notes?: string | null
      status?: "scheduled" | "completed" | "cancelled"
    }) => {
      const { shiftId, ...body } = input
      return apiFetch<AdminShift>("/api/v1/admin/shifts/" + shiftId, {
        method: "PATCH",
        json: body,
      })
    },
    onSuccess: invalidate,
  })
}

export function useDeleteShift() {
  const invalidate = useInvalidate()
  return useMutation({
    mutationFn: (shiftId: string) =>
      apiFetch("/api/v1/admin/shifts/" + shiftId, { method: "DELETE" }),
    onSuccess: invalidate,
  })
}
