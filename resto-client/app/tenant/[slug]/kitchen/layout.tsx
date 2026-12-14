import { Role } from "@/lib/rbac"
import { requirePanel } from "@/lib/tenant/server"
import { StaffRealtimeProvider } from "@/lib/realtime/provider"
import { RoleDashboardShell } from "@/components/dashboard/role-dashboard-shell"

export default async function KitchenLayout({
  children,
  params,
}: {
  children: React.ReactNode
  params: Promise<{ slug: string }>
}) {
  const { slug } = await params
  const ctx = await requirePanel(Role.Kitchen, slug)

  return (
    <StaffRealtimeProvider>
      <RoleDashboardShell
        currentRole="Kitchen"
        tenantName={ctx.tenant.name}
        tenantSlug={ctx.tenant.slug}
        user={{
          name: ctx.session.user.name ?? "",
          email: ctx.session.user.email ?? "",
        }}
        userRoles={ctx.member.roles}
      >
        {children}
      </RoleDashboardShell>
    </StaffRealtimeProvider>
  )
}
