/**
 * Employee hooks — list, shifts, attendance.
 */
"use client"

import { useQuery } from "@tanstack/react-query"

import { api, qkeys } from "@/lib/api/client"

export type Employee = {
  id: string
  branchId: string
  employeeCode: string
  displayName: string
  email: string | null
  phone: string | null
  employmentType: string
  status: "active" | "inactive" | "terminated"
  startDate: string | null
  endDate: string | null
  skills: string[]
  roles: { role: { id: string; name: string; permissions: string[] } }[]
}

export function useEmployees(filter: {
  branchId?: string
  status?: "active" | "inactive" | "terminated"
} = {}) {
  return useQuery({
    queryKey: qkeys.employees.list(filter),
    queryFn: () =>
      api.get<Employee[]>("/api/employees", {
        query: { branchId: filter.branchId, status: filter.status },
      }),
    refetchInterval: 60_000,
  })
}

export function useEmployeeDetail(employeeId: string | null) {
  return useQuery({
    queryKey: employeeId
      ? qkeys.employees.detail(employeeId)
      : qkeys.employees.detail("none"),
    queryFn: () => api.get<Employee>(`/api/employees/${employeeId}`),
    enabled: !!employeeId,
  })
}

export type Shift = {
  id: string
  employeeId: string
  branchId: string
  startsAt: string
  endsAt: string
  role: string | null
  station: string | null
  notes: string | null
  status: string
}

export function useEmployeeShifts(employeeId: string | null, range?: { from?: string; to?: string }) {
  return useQuery({
    queryKey: employeeId
      ? qkeys.employees.shifts(employeeId, range)
      : qkeys.employees.shifts("none", range),
    queryFn: () =>
      api.get<Shift[]>(`/api/employees/${employeeId}/shifts`, {
        query: { from: range?.from, to: range?.to },
      }),
    enabled: !!employeeId,
    refetchInterval: 60_000,
  })
}

export type AttendanceRecord = {
  id: string
  employeeId: string
  branchId: string
  action: "clock_in" | "clock_out"
  shiftId: string | null
  notes: string | null
  occurredAt: string
}

export type AttendanceList = {
  items: AttendanceRecord[]
  nextCursor: string | null
}

export function useEmployeeAttendance(employeeId: string | null) {
  return useQuery({
    queryKey: employeeId
      ? qkeys.employees.attendance(employeeId)
      : qkeys.employees.attendance("none"),
    queryFn: () =>
      api.get<AttendanceList>(`/api/employees/${employeeId}/attendance`, {
        query: { limit: 50 },
      }),
    enabled: !!employeeId,
    refetchInterval: 30_000,
  })
}
