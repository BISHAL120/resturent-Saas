import { Role } from "@/lib/rbac"
import { requirePanel } from "@/lib/tenant/server"
import { StaffRealtimeProvider } from "@/lib/realtime/provider"
import { DashboardShell } from "@/components/dashboard/dashboard-shell"
import { SubscriptionBanner } from "@/components/admin/subscription-banner"

export default async function AdminLayout({
  children,
  params,
}: {
  children: React.ReactNode
  params: Promise<{ slug: string }>
}) {
  const { slug } = await params
  await requirePanel(Role.Admin, slug)
  return (
    <StaffRealtimeProvider>
      <DashboardShell>
        <SubscriptionBanner />
        {children}
      </DashboardShell>
    </StaffRealtimeProvider>
  )
}
