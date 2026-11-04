import { Role } from "@/lib/rbac"
import { requirePanel } from "@/lib/tenant/server"
import { DashboardShell } from "@/components/dashboard/dashboard-shell"

export default async function AdminLayout({
  children,
  params,
}: {
  children: React.ReactNode
  params: Promise<{ slug: string }>
}) {
  const { slug } = await params
  await requirePanel(Role.Admin, slug)
  return <DashboardShell>{children}</DashboardShell>
}
