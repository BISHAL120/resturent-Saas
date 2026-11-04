import { Role } from "@/lib/rbac"
import { requireRole } from "@/lib/tenant/server"
import { OverviewLive } from "@/components/admin/overview-live"

export const dynamic = "force-dynamic"

export default async function AdminOverviewPage() {
  const ctx = await requireRole(Role.Admin)
  return <OverviewLive tenantName={ctx.tenant.name} />
}
