/**
 * Employee hooks — list, shifts, attendance (Mock-powered for UI).
 */
"use client"

import { useQuery } from "@tanstack/react-query"
import { qkeys } from "@/lib/api/client"
import { mockEmployees } from "@/lib/mock-data"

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

const EMPLOYEES: Employee[] = mockEmployees.map((e, idx) => ({
  id: e.id,
  branchId: "branch-main",
  employeeCode: e.employeeCode,
  displayName: e.displayName,
  email: e.email,
  phone: `+1 (415) 555-020${idx}`,
  employmentType: e.employmentType,
  status: e.status as "active",
  startDate: "2025-01-10",
  endDate: null,
  skills: ["Food Safety", "Hospitality", "Inventory"],
  roles: [{ role: { id: `r_${idx}`, name: e.role, permissions: ["*"] } }],
}))

export function useEmployees(filter: {
  branchId?: string
  status?: "active" | "inactive" | "terminated"
} = {}) {
  return useQuery({
    queryKey: qkeys.employees.list(filter),
    queryFn: async (): Promise<Employee[]> => EMPLOYEES,
    refetchInterval: 60_000,
  })
}

export function useEmployeeDetail(employeeId: string | null) {
  return useQuery({
    queryKey: employeeId
      ? qkeys.employees.detail(employeeId)
      : qkeys.employees.detail("none"),
    queryFn: async (): Promise<Employee | null> => {
      return EMPLOYEES.find((e) => e.id === employeeId) ?? null
    },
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
    queryFn: async (): Promise<Shift[]> => [
      {
        id: "sh_1",
        employeeId: employeeId || "emp_1",
        branchId: "branch-main",
        startsAt: new Date(Date.now() - 4 * 3600 * 1000).toISOString(),
        endsAt: new Date(Date.now() + 4 * 3600 * 1000).toISOString(),
        role: "Shift Lead",
        station: "Floor",
        notes: "Evening rush management",
        status: "active",
      },
    ],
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
    queryFn: async (): Promise<AttendanceList> => ({
      items: [
        {
          id: "att_1",
          employeeId: employeeId || "emp_1",
          branchId: "branch-main",
          action: "clock_in",
          shiftId: "sh_1",
          notes: null,
          occurredAt: new Date(Date.now() - 4 * 3600 * 1000).toISOString(),
        },
      ],
      nextCursor: null,
    }),
    enabled: !!employeeId,
    refetchInterval: 30_000,
  })
}
