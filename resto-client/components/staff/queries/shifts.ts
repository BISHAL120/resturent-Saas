"use client"

import { useQuery } from "@tanstack/react-query"

import { apiFetch } from "@/lib/api/client"

export type MyShift = {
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
}

export const myShiftKeys = {
  list: (from: string, to: string) => ["staff", "shifts", from, to] as const,
}

export function useMyShifts(range: { from: string; to: string }) {
  return useQuery({
    queryKey: myShiftKeys.list(range.from, range.to),
    queryFn: () =>
      apiFetch<MyShift[]>(
        "/api/v1/staff/shifts?from=" +
          encodeURIComponent(range.from) +
          "&to=" +
          encodeURIComponent(range.to),
      ),
    staleTime: 0,
  })
}
