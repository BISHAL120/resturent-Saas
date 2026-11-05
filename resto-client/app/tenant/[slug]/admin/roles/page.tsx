import {
  redirectForTenantApiError,
  requireRole,
} from "@/lib/tenant/server"
import { Role } from "@/lib/rbac"
import { expressGet } from "@/lib/api/express"
import { AdminRolesTable } from "./admin-roles-table"
import { InvitationsPanel } from "@/components/admin/invitations-panel"
import { Badge } from "@/components/ui/badge"

type MemberRow = {
  id: string
  userId: string
  name: string
  email: string
  role: string
  roles: string[]
  isActive: boolean
  createdAt: string
}

export default async function AdminPage() {
  const ctx = await requireRole(Role.Admin)
  const members = await expressGet<MemberRow[]>("/api/v1/admin/members").catch(
    (error) => redirectForTenantApiError(error, "/admin/roles"),
  )

  const serializedMembers = members.map((member) => ({
    id: member.id,
    userId: member.userId,
    role: member.role,
    roles: member.roles,
    isActive: member.isActive,
    createdAt: member.createdAt,
    user: {
      id: member.userId,
      name: member.name,
      email: member.email,
    },
  }))

  return (
    <div className="space-y-6">
      {/* Header Info */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">
            User Roles & Access Control
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            Manage your restaurant team members and grant access to the Admin, Manager, Waiter, and Kitchen dashboards.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Badge variant="secondary" className="px-3 py-1 text-xs">
            Plan: {ctx.tenant.subscription?.plan ?? "trialing"}
          </Badge>
          <Badge variant="outline" className="px-3 py-1 text-xs font-mono">
            {ctx.tenant.slug}
          </Badge>
        </div>
      </div>

      {/* Roles Table */}
      <AdminRolesTable
        initialMembers={serializedMembers}
        currentUserId={ctx.session.user.id}
      />

      <InvitationsPanel />
    </div>
  )
}