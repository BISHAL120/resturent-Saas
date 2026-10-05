import { redirect } from "next/navigation"
import { headers } from "next/headers"
import { auth } from "@/lib/auth"
import { prisma } from "@/lib/prisma"
import { isSubscriptionActive } from "@/lib/plans"
import { hasRole, Role } from "@/lib/rbac"
import { getTenantBySlug } from "@/lib/tenant/server"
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
  const session = await auth.api.getSession({ headers: await headers() })
  if (!session?.user) {
    redirect(`/login?next=/waiter`)
  }

  const tenant = await getTenantBySlug(slug.toLowerCase())
  if (!tenant || tenant.status !== "active") {
    redirect("/login")
  }

  const member = await prisma.member.findUnique({
    where: { organizationId_userId: { organizationId: tenant.id, userId: session.user.id } },
    select: { roles: true, isActive: true },
  })
  if (!member || !member.isActive) {
    redirect("/forbidden")
  }

  // Waiters and Admins can access waiter dashboard
  const isAdmin = hasRole(member.roles, Role.Admin)
  if (!isAdmin && !hasRole(member.roles, Role.Waiter)) {
    redirect("/forbidden")
  }
  if (!isAdmin && !isSubscriptionActive(tenant.subscription)) {
    redirect("/subscription-inactive")
  }

  return (
    <RoleDashboardShell
      currentRole="Waiter"
      tenantName={tenant.name}
      tenantSlug={tenant.slug}
      user={{
        name: session.user.name ?? "",
        email: session.user.email ?? "",
      }}
      userRoles={member.roles}
    >
      <WaiterShell>{children}</WaiterShell>
    </RoleDashboardShell>
  )
}
