import { Role } from "@/lib/rbac"
import { requirePanel } from "@/lib/tenant/server"
import { StaffRealtimeProvider } from "@/lib/realtime/provider"
import { RoleDashboardShell } from "@/components/dashboard/role-dashboard-shell"
import { WaiterShell } from "@/components/waiter/waiter-shell"

export default async function WaiterLayout({
  children,
  params,
}: {
  children: React.ReactNode
  params: Promise<{ slug: string }>
}) {
  const { slug } = await params
  const ctx = await requirePanel(Role.Waiter, slug)

  return (
    <StaffRealtimeProvider>
      <RoleDashboardShell
        currentRole="Waiter"
        tenantName={ctx.tenant.name}
        tenantSlug={ctx.tenant.slug}
        user={{
          name: ctx.session.user.name ?? "",
          email: ctx.session.user.email ?? "",
        }}
        userRoles={ctx.member.roles}
      >
        <WaiterShell>{children}</WaiterShell>
      </RoleDashboardShell>
    </StaffRealtimeProvider>
  )
}
