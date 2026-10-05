/**
 * Employees — Tabs: Roster / Shifts / Attendance.
 *
 * Roster and shifts are loaded for the whole branch (list endpoint). The
 * Attendance tab requires picking one employee first because the
 * attendance endpoint is per-employee.
 */
"use client"

import * as React from "react"

import { DataTable, type DataTableColumn } from "@/components/dashboard/data-table"
import { EmptyState } from "@/components/dashboard/empty-state"
import { PageHeader } from "@/components/dashboard/page-header"
import { Button } from "@/components/ui/button"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { useActiveBranch } from "@/components/dashboard/queries/use-active-branch"
import {
  useEmployeeAttendance,
  useEmployeeShifts,
  useEmployees,
  type Employee,
  type Shift,
  type AttendanceRecord,
} from "@/components/dashboard/queries/employees"

export function EmployeesClient() {
  const { branchId, isLoading: branchLoading } = useActiveBranch()
  const [selectedEmployeeId, setSelectedEmployeeId] = React.useState<
    string | null
  >(null)

  if (branchLoading) {
    return <div className="text-[13px] text-muted-foreground">Loading…</div>
  }
  if (!branchId) {
    return (
      <EmptyState
        title="No branch selected"
        description="Employees are tracked per branch. Create one from Settings."
      />
    )
  }

  return (
    <div className="space-y-4">
      <PageHeader
        title="Employees"
        subtitle="Roster · shifts · attendance."
        actions={
          <Button className="rounded-xl" disabled>
            + Add employee
          </Button>
        }
      />

      <Tabs defaultValue="roster" className="space-y-4">
        <TabsList className="rounded-xl">
          <TabsTrigger value="roster" className="rounded-lg">
            Roster
          </TabsTrigger>
          <TabsTrigger value="shifts" className="rounded-lg">
            Shifts
          </TabsTrigger>
          <TabsTrigger value="attendance" className="rounded-lg">
            Attendance
          </TabsTrigger>
        </TabsList>

        <TabsContent value="roster">
          <RosterTab branchId={branchId} />
        </TabsContent>

        <TabsContent value="shifts">
          <ShiftsTab
            branchId={branchId}
            selectedEmployeeId={selectedEmployeeId}
            onSelect={setSelectedEmployeeId}
          />
        </TabsContent>

        <TabsContent value="attendance">
          <AttendanceTab
            selectedEmployeeId={selectedEmployeeId}
            onSelect={setSelectedEmployeeId}
          />
        </TabsContent>
      </Tabs>
    </div>
  )
}

function RosterTab({ branchId }: { branchId: string }) {
  const roster = useEmployees({ branchId })
  const rows = roster.data ?? []

  const columns = React.useMemo<Array<DataTableColumn<Employee>>>(
    () => [
      {
        id: "code",
        header: "Code",
        cell: (r) => (
          <span className="font-mono text-[12px]">{r.employeeCode}</span>
        ),
        sortValue: (r) => r.employeeCode,
      },
      {
        id: "name",
        header: "Name",
        cell: (r) => <span className="font-medium">{r.displayName}</span>,
        sortValue: (r) => r.displayName.toLowerCase(),
      },
      {
        id: "roles",
        header: "Roles",
        cell: (r) =>
          r.roles.length === 0 ? (
            <span className="text-muted-foreground">—</span>
          ) : (
            <div className="flex flex-wrap gap-1">
              {r.roles.map(({ role }) => (
                <span
                  key={role.id}
                  className="text-[10px] px-1.5 py-0.5 rounded-full bg-muted text-foreground"
                >
                  {role.name}
                </span>
              ))}
            </div>
          ),
      },
      {
        id: "type",
        header: "Type",
        cell: (r) => (
          <span className="capitalize text-[12px]">
            {r.employmentType.replace("_", " ")}
          </span>
        ),
      },
      {
        id: "status",
        header: "Status",
        cell: (r) => (
          <span
            className={
              "text-[10px] px-1.5 py-0.5 rounded-full font-medium capitalize " +
              (r.status === "active"
                ? "bg-emerald-100 text-emerald-900 dark:bg-emerald-900/30 dark:text-emerald-200"
                : r.status === "inactive"
                ? "bg-amber-100 text-amber-900 dark:bg-amber-900/30 dark:text-amber-200"
                : "bg-rose-100 text-rose-900 dark:bg-rose-900/30 dark:text-rose-200")
            }
          >
            {r.status}
          </span>
        ),
      },
      {
        id: "start",
        header: "Started",
        align: "right",
        cell: (r) => (
          <span className="text-[12px] text-muted-foreground tabular-nums">
            {r.startDate?.slice(0, 10) ?? "—"}
          </span>
        ),
        sortValue: (r) => r.startDate ?? "",
      },
    ],
    [],
  )

  if (roster.isLoading && rows.length === 0) {
    return <Skeleton />
  }
  if (rows.length === 0) {
    return (
      <EmptyState
        title="No employees on roster"
        description="Add your first employee to start tracking shifts."
      />
    )
  }

  return <DataTable columns={columns} rows={rows} getRowId={(r) => r.id} />
}

function ShiftsTab({
  branchId,
  selectedEmployeeId,
  onSelect,
}: {
  branchId: string
  selectedEmployeeId: string | null
  onSelect: (id: string | null) => void
}) {
  const roster = useEmployees({ branchId })
  const employees = roster.data ?? []
  const effectiveId =
    selectedEmployeeId ?? employees[0]?.id ?? null
  const shifts = useEmployeeShifts(effectiveId)

  const columns = React.useMemo<Array<DataTableColumn<Shift>>>(
    () => [
      {
        id: "starts",
        header: "Starts",
        cell: (r) => (
          <span className="font-mono text-[12px]">
            {r.startsAt.slice(0, 16).replace("T", " ")}
          </span>
        ),
        sortValue: (r) => r.startsAt,
      },
      {
        id: "ends",
        header: "Ends",
        cell: (r) => (
          <span className="font-mono text-[12px]">
            {r.endsAt.slice(0, 16).replace("T", " ")}
          </span>
        ),
        sortValue: (r) => r.endsAt,
      },
      {
        id: "role",
        header: "Role",
        cell: (r) => r.role ?? <span className="text-muted-foreground">—</span>,
      },
      {
        id: "station",
        header: "Station",
        cell: (r) =>
          r.station ?? <span className="text-muted-foreground">—</span>,
      },
      {
        id: "notes",
        header: "Notes",
        cell: (r) => r.notes ?? <span className="text-muted-foreground">—</span>,
      },
    ],
    [],
  )

  return (
    <div className="space-y-3">
      <EmployeePicker
        employees={employees}
        value={effectiveId}
        onChange={onSelect}
      />
      {!effectiveId ? (
        <EmptyState
          title="Select an employee"
          description="Pick someone from the roster to see their shifts."
        />
      ) : shifts.isLoading ? (
        <Skeleton />
      ) : (shifts.data ?? []).length === 0 ? (
        <EmptyState
          title="No upcoming shifts"
          description="This employee doesn't have any shifts scheduled."
        />
      ) : (
        <DataTable
          columns={columns}
          rows={shifts.data ?? []}
          getRowId={(r) => r.id}
          defaultSort={{ id: "starts", dir: "asc" }}
        />
      )}
    </div>
  )
}

function AttendanceTab({
  selectedEmployeeId,
  onSelect,
}: {
  selectedEmployeeId: string | null
  onSelect: (id: string | null) => void
}) {
  // Attendance tab also needs to know which branch the user is on.
  const { branchId } = useActiveBranch()
  const roster = useEmployees(branchId ? { branchId } : {})
  const employees = roster.data ?? []
  const effectiveId = selectedEmployeeId ?? employees[0]?.id ?? null
  const attendance = useEmployeeAttendance(effectiveId)

  const columns = React.useMemo<Array<DataTableColumn<AttendanceRecord>>>(
    () => [
      {
        id: "occurred",
        header: "When",
        cell: (r) => (
          <span className="font-mono text-[12px]">
            {r.occurredAt.slice(0, 16).replace("T", " ")}
          </span>
        ),
        sortValue: (r) => r.occurredAt,
      },
      {
        id: "action",
        header: "Action",
        cell: (r) => (
          <span
            className={
              "text-[10px] px-1.5 py-0.5 rounded-full font-medium " +
              (r.action === "clock_in"
                ? "bg-emerald-100 text-emerald-900 dark:bg-emerald-900/30 dark:text-emerald-200"
                : "bg-amber-100 text-amber-900 dark:bg-amber-900/30 dark:text-amber-200")
            }
          >
            {r.action.replace("_", " ")}
          </span>
        ),
      },
      {
        id: "shift",
        header: "Shift",
        cell: (r) =>
          r.shiftId ? (
            <span className="font-mono text-[11px] text-muted-foreground">
              {r.shiftId.slice(-6)}
            </span>
          ) : (
            <span className="text-muted-foreground">—</span>
          ),
      },
      {
        id: "notes",
        header: "Notes",
        cell: (r) => r.notes ?? <span className="text-muted-foreground">—</span>,
      },
    ],
    [],
  )

  return (
    <div className="space-y-3">
      <EmployeePicker
        employees={employees}
        value={effectiveId}
        onChange={onSelect}
      />
      {!effectiveId ? (
        <EmptyState
          title="Select an employee"
          description="Pick someone from the roster to see their attendance."
        />
      ) : attendance.isLoading ? (
        <Skeleton />
      ) : (attendance.data?.items ?? []).length === 0 ? (
        <EmptyState
          title="No attendance records"
          description="This employee hasn't clocked in or out yet."
        />
      ) : (
        <DataTable
          columns={columns}
          rows={attendance.data?.items ?? []}
          getRowId={(r) => r.id}
          defaultSort={{ id: "occurred", dir: "desc" }}
        />
      )}
    </div>
  )
}

function EmployeePicker({
  employees,
  value,
  onChange,
}: {
  employees: Employee[]
  value: string | null
  onChange: (id: string | null) => void
}) {
  return (
    <div className="flex items-center gap-2">
      <span className="text-[11px] uppercase tracking-wide text-muted-foreground">
        Employee
      </span>
      <select
        value={value ?? ""}
        onChange={(e) => onChange(e.target.value || null)}
        className="h-9 rounded-xl border border-border bg-card px-2 text-[12px]"
      >
        <option value="">Select…</option>
        {employees.map((e) => (
          <option key={e.id} value={e.id}>
            {e.displayName} ({e.employeeCode})
          </option>
        ))}
      </select>
    </div>
  )
}

function Skeleton() {
  return (
    <div className="space-y-2">
      {Array.from({ length: 6 }).map((_, i) => (
        <div key={i} className="h-10 rounded-2xl bg-muted animate-pulse" />
      ))}
    </div>
  )
}
