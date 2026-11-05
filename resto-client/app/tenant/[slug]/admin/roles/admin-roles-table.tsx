"use client"

import * as React from "react"
import { toast } from "sonner"
import { apiFetch } from "@/lib/api/client"
import { ALL_ROLES, Role, type RoleName, contains } from "@/lib/rbac"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"

export interface SerializedMember {
  id: string
  userId: string
  role: string // Better-Auth member role ("owner" | "admin" | "member")
  roles: string[] // App role array ["Admin", "Manager", "Waiter", "Kitchen"]
  isActive: boolean
  createdAt: string
  user: {
    id: string
    name: string
    email: string
  }
}

interface AdminRolesTableProps {
  initialMembers: SerializedMember[]
  currentUserId: string
}

export function AdminRolesTable({ initialMembers, currentUserId }: AdminRolesTableProps) {
  const [members, setMembers] = React.useState<SerializedMember[]>(initialMembers)
  const [loadingMemberId, setLoadingMemberId] = React.useState<string | null>(null)

  async function applyRoles(member: SerializedMember, nextRoles: string[]) {
    if (nextRoles.length === 0) {
      toast.error("A member needs at least one role.")
      return
    }

    setLoadingMemberId(member.id)
    try {
      const updated = await apiFetch<{ roles: string[] }>(
        "/api/v1/admin/members/" + member.id,
        { method: "PATCH", json: { roles: nextRoles } },
      )
      setMembers((prev) =>
        prev.map((m) =>
          m.id === member.id ? { ...m, roles: updated.roles } : m,
        ),
      )
      toast.success(
        `${member.user.name}: ${updated.roles.join(", ")}`,
      )
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : "Failed to update roles. Please try again.",
      )
    } finally {
      setLoadingMemberId(null)
    }
  }

  async function handleToggleRole(member: SerializedMember, roleToToggle: RoleName) {
    const hasRoleCurrently = contains(member.roles, roleToToggle)
    const nextRoles = hasRoleCurrently
      ? member.roles.filter((r) => r !== roleToToggle)
      : [...member.roles, roleToToggle]

    await applyRoles(member, nextRoles)
  }

  async function applyActivation(member: SerializedMember, isActive: boolean) {
    setLoadingMemberId(member.id)
    try {
      const updated = await apiFetch<{ isActive: boolean }>(
        "/api/v1/admin/members/" + member.id,
        { method: "PATCH", json: { isActive } },
      )
      setMembers((prev) =>
        prev.map((m) =>
          m.id === member.id ? { ...m, isActive: updated.isActive } : m,
        ),
      )
      toast.success(
        `${member.user.name}: ${updated.isActive ? "activated" : "deactivated"}`,
      )
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : "Failed to update activation. Please try again.",
      )
    } finally {
      setLoadingMemberId(null)
    }
  }

  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-border bg-card overflow-hidden shadow-sm">
        <Table>
          <TableHeader className="bg-muted/40">
            <TableRow className="border-border">
              <TableHead className="font-semibold text-xs py-3.5">User</TableHead>
              <TableHead className="font-semibold text-xs py-3.5">Account Email</TableHead>
              <TableHead className="font-semibold text-xs py-3.5">Org Status</TableHead>
              <TableHead className="font-semibold text-xs py-3.5">Access</TableHead>
              <TableHead className="font-semibold text-xs py-3.5">Assigned Roles (Click to toggle)</TableHead>
              <TableHead className="font-semibold text-xs py-3.5 text-right">Quick Presets</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {members.map((member) => {
              const isCurrentUser = member.userId === currentUserId
              const isLoading = loadingMemberId === member.id

              return (
                <TableRow key={member.id} className="border-border hover:bg-muted/20">
                  <TableCell className="py-4">
                    <div className="flex items-center gap-3">
                      <div className="size-8 rounded-full bg-primary/10 text-primary font-semibold text-xs grid place-items-center">
                        {member.user.name.slice(0, 1).toUpperCase()}
                      </div>
                      <div>
                        <div className="font-medium text-sm text-foreground flex items-center gap-1.5">
                          {member.user.name}
                          {isCurrentUser && (
                            <span className="text-[10px] text-muted-foreground font-normal bg-muted px-1.5 py-0.5 rounded">
                              You
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-muted-foreground">ID: {member.userId.slice(0, 8)}...</div>
                      </div>
                    </div>
                  </TableCell>

                  <TableCell className="py-4 text-sm text-muted-foreground">
                    {member.user.email}
                  </TableCell>

                  <TableCell className="py-4">
                    <Badge variant="outline" className="capitalize text-xs font-normal bg-background">
                      {member.role}
                    </Badge>
                  </TableCell>

                  <TableCell className="py-4">
                    <div className="flex items-center gap-2">
                      <Badge
                        variant={member.isActive ? "default" : "secondary"}
                        className="text-[10px]"
                      >
                        {member.isActive ? "Active" : "Pending"}
                      </Badge>
                      <Button
                        size="xs"
                        variant={member.isActive ? "ghost" : "outline"}
                        disabled={isLoading}
                        onClick={() => applyActivation(member, !member.isActive)}
                        className="h-7 rounded-lg text-[11px]"
                      >
                        {member.isActive ? "Deactivate" : "Approve"}
                      </Button>
                    </div>
                  </TableCell>

                  <TableCell className="py-4">
                    <div className="flex flex-wrap items-center gap-1.5">
                      {ALL_ROLES.map((role) => {
                        // Check if the role array contains the required role
                        const isAssigned = contains(member.roles, role)

                        return (
                          <button
                            key={role}
                            type="button"
                            disabled={isLoading}
                            onClick={() => handleToggleRole(member, role)}
                            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-medium transition-all ${
                              isAssigned
                                ? "bg-primary text-primary-foreground shadow-xs hover:bg-primary/90"
                                : "bg-muted text-muted-foreground hover:bg-muted/80 hover:text-foreground border border-border/50"
                            } ${isLoading ? "opacity-60 cursor-not-allowed" : "cursor-pointer"}`}
                            title={`Click to ${isAssigned ? "remove" : "grant"} ${role} role`}
                          >
                            <span>{isAssigned ? "✓" : "+"}</span>
                            <span>{role}</span>
                          </button>
                        )
                      })}
                    </div>
                  </TableCell>

                  <TableCell className="py-4 text-right">
                    <div className="flex items-center justify-end gap-1.5">
                      <Button
                        variant="ghost"
                        size="xs"
                        disabled={isLoading}
                        onClick={() => applyRoles(member, [Role.Admin, Role.Manager])}
                        className="text-[11px] h-7 px-2 text-muted-foreground"
                      >
                        Admin + Mgr
                      </Button>
                      <Button
                        variant="ghost"
                        size="xs"
                        disabled={isLoading}
                        onClick={() => applyRoles(member, [Role.Waiter, Role.Kitchen])}
                        className="text-[11px] h-7 px-2 text-muted-foreground"
                      >
                        Floor + Kitchen
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              )
            })}
          </TableBody>
        </Table>
      </div>

      <p className="text-xs text-muted-foreground px-1">
        💡 Tip: Users can hold multiple roles simultaneously. New self-signups
        stay Pending until an Admin approves them, and only active members can
        open the staff panels.
      </p>
    </div>
  )
}
