import { Role } from "@/lib/rbac"
import { requirePanel } from "@/lib/tenant/server"
import { ManagerShell } from "@/components/manager/manager-shell"

export default async function ManagerLayout({
  children,
  params,
}: {
  children: React.ReactNode
  params: Promise<{ slug: string }>
}) {
  const { slug } = await params
  const ctx = await requirePanel(Role.Manager, slug)

  return (
    <ManagerShell
      tenantName={ctx.tenant.name}
      user={{
        name: ctx.session.user.name ?? "",
        email: ctx.session.user.email ?? "",
      }}
      userRoles={ctx.member.roles}
    >
      {children}
    </ManagerShell>
  )
}
