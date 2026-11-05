import { requireRole } from "@/lib/tenant/server"
import { Role } from "@/lib/rbac"
import { prisma } from "@/lib/prisma"
import { AdminRolesTable } from "./admin-roles-table"
import { InvitationsPanel } from "@/components/admin/invitations-panel"
import { Badge } from "@/components/ui/badge"

export default async function AdminPage() {
  const ctx = await requireRole(Role.Admin)

  const members = await prisma.member.findMany({
    where: { organizationId: ctx.tenant.id },
    include: {
      user: {
        select: {
          id: true,
          name: true,
          email: true,
        },
      },
    },
    orderBy: { createdAt: "asc" },
  })

  const serializedMembers = members.map((m) => ({
    id: m.id,
    userId: m.userId,
    role: m.role,
    roles: m.roles,
    isActive: m.isActive,
    createdAt: m.createdAt.toISOString(),
    user: m.user,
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