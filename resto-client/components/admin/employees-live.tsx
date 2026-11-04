"use client"

/**
 * Admin employees — HR records only; panel access stays in Staff roles.
 */
import * as React from "react"

import { ConfirmDialog } from "@/components/dashboard/confirm-dialog"
import { EmptyState } from "@/components/dashboard/empty-state"
import { PageHeader } from "@/components/dashboard/page-header"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"

import {
  useAdminEmployees,
  useCreateEmployee,
  useDeleteEmployee,
  useUpdateEmployee,
  type AdminEmployee,
} from "./queries/live"

export function EmployeesLive() {
  const query = useAdminEmployees()
  const update = useUpdateEmployee()
  const remove = useDeleteEmployee()
  const [adding, setAdding] = React.useState(false)
  const [deleting, setDeleting] = React.useState<AdminEmployee | null>(null)

  const employees = query.data ?? []

  return (
    <div>
      <PageHeader
        title="Employees"
        subtitle="HR records. Panel access is managed separately in Staff roles."
        actions={
          <Button className="rounded-xl" onClick={() => setAdding(true)}>
            Add employee
          </Button>
        }
      />

      {query.isError ? (
        <div className="rounded-2xl border border-destructive/30 bg-destructive/5 p-6 space-y-3">
          <p className="text-sm text-destructive">
            {query.error instanceof Error ? query.error.message : "Could not load employees."}
          </p>
          <Button variant="outline" className="rounded-xl" onClick={() => void query.refetch()}>
            Retry
          </Button>
        </div>
      ) : query.isPending ? (
        <div className="h-40 animate-pulse rounded-2xl border border-border bg-muted/30" />
      ) : employees.length === 0 ? (
        <EmptyState
          title="No employees yet"
          description="Add the team so shifts and payroll can build on these records."
        />
      ) : (
        <div className="overflow-hidden rounded-2xl border border-border bg-card">
          <table className="w-full text-sm">
            <thead className="bg-muted/40 text-left text-xs uppercase tracking-wide text-muted-foreground">
              <tr>
                <th className="px-4 py-2.5 font-medium">Name</th>
                <th className="px-4 py-2.5 font-medium">Role</th>
                <th className="px-4 py-2.5 font-medium">Type</th>
                <th className="px-4 py-2.5 font-medium">Status</th>
                <th className="px-4 py-2.5" />
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {employees.map((employee) => (
                <tr key={employee.id}>
                  <td className="px-4 py-3">
                    <p className="font-medium">{employee.name}</p>
                    <p className="text-xs text-muted-foreground">
                      {employee.email ?? "No email"}
                    </p>
                  </td>
                  <td className="px-4 py-3">{employee.roleTitle}</td>
                  <td className="px-4 py-3 capitalize">
                    {employee.employmentType.replace("_", " ")}
                  </td>
                  <td className="px-4 py-3">
                    <Badge
                      variant={employee.status === "active" ? "default" : "secondary"}
                      className="text-[10px] capitalize"
                    >
                      {employee.status}
                    </Badge>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <div className="flex justify-end gap-2">
                      <Button
                        size="sm"
                        variant="outline"
                        className="h-8 rounded-lg"
                        disabled={update.isPending}
                        onClick={() =>
                          update.mutate({
                            employeeId: employee.id,
                            status: employee.status === "active" ? "inactive" : "active",
                          })
                        }
                      >
                        {employee.status === "active" ? "Deactivate" : "Activate"}
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        className="h-8 rounded-lg text-destructive"
                        onClick={() => setDeleting(employee)}
                      >
                        Delete
                      </Button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <CreateEmployeeDialog
        open={adding}
        onClose={() => setAdding(false)}
      />

      <ConfirmDialog
        open={deleting !== null}
        onOpenChange={(open) => {
          if (!open) setDeleting(null)
        }}
        title="Delete employee record?"
        description={
          deleting
            ? "Removes the HR record for " + deleting.name + ". Panel access is not affected."
            : undefined
        }
        confirmLabel="Delete"
        destructive
        loading={remove.isPending}
        onConfirm={() => {
          if (!deleting) return
          remove.mutate(deleting.id, { onSuccess: () => setDeleting(null) })
        }}
      />

      {(update.isError || remove.isError) && (
        <p className="mt-3 text-xs text-destructive">
          {((update.error ?? remove.error) as Error | null)?.message ??
            "Could not update the employee."}
        </p>
      )}
    </div>
  )
}

function CreateEmployeeDialog({
  open,
  onClose,
}: {
  open: boolean
  onClose: () => void
}) {
  const create = useCreateEmployee()
  const [name, setName] = React.useState("")
  const [roleTitle, setRoleTitle] = React.useState("")
  const [employmentType, setEmploymentType] = React.useState<
    "full_time" | "part_time" | "contract"
  >("full_time")
  const [email, setEmail] = React.useState("")

  function reset() {
    setName("")
    setRoleTitle("")
    setEmploymentType("full_time")
    setEmail("")
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) reset()
        onClose()
      }}
    >
      <DialogContent className="max-w-md rounded-2xl">
        <DialogHeader>
          <DialogTitle className="text-[15px] font-semibold">Add employee</DialogTitle>
        </DialogHeader>

        <div className="space-y-3">
          <label className="block text-xs font-medium" htmlFor="employee-name">
            Name
          </label>
          <Input
            id="employee-name"
            value={name}
            onChange={(event) => setName(event.target.value)}
            className="rounded-xl"
          />

          <label className="block text-xs font-medium" htmlFor="employee-role">
            Role title
          </label>
          <Input
            id="employee-role"
            value={roleTitle}
            onChange={(event) => setRoleTitle(event.target.value)}
            placeholder="Head Waiter"
            className="rounded-xl"
          />

          <label className="block text-xs font-medium" htmlFor="employee-email">
            Email (optional)
          </label>
          <Input
            id="employee-email"
            type="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            className="rounded-xl"
          />

          <label className="block text-xs font-medium" htmlFor="employee-type">
            Employment type
          </label>
          <select
            id="employee-type"
            value={employmentType}
            onChange={(event) =>
              setEmploymentType(event.target.value as "full_time" | "part_time" | "contract")
            }
            className="h-9 w-full rounded-xl border border-border bg-card px-2 text-sm capitalize"
          >
            <option value="full_time">Full time</option>
            <option value="part_time">Part time</option>
            <option value="contract">Contract</option>
          </select>

          {create.isError && (
            <p className="text-xs text-destructive">
              {create.error instanceof Error ? create.error.message : "Could not save."}
            </p>
          )}
        </div>

        <DialogFooter>
          <Button variant="ghost" className="rounded-xl" onClick={onClose}>
            Cancel
          </Button>
          <Button
            className="rounded-xl"
            disabled={create.isPending || name.trim() === "" || roleTitle.trim() === ""}
            onClick={() => {
              create.mutate(
                {
                  name: name.trim(),
                  roleTitle: roleTitle.trim(),
                  employmentType,
                  ...(email.trim() ? { email: email.trim() } : {}),
                },
                {
                  onSuccess: () => {
                    reset()
                    onClose()
                  },
                },
              )
            }}
          >
            {create.isPending ? "Saving…" : "Add employee"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
