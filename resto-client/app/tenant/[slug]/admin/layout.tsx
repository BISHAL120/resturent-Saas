import { redirect } from "next/navigation"
import { headers } from "next/headers"
import { auth } from "@/lib/auth"
import { prisma } from "@/lib/prisma"
import { hasRole, homePathFor, Role } from "@/lib/rbac"
import { getTenantBySlug } from "@/lib/tenant/server"
import { DashboardShell } from "@/components/dashboard/dashboard-shell"

export default async function AdminLayout({
  children,
  params,
}: {
  children: React.ReactNode
  params: Promise<{ slug: string }>
}) {
  const { slug } = await params
  const session = await auth.api.getSession({ headers: await headers() })
  if (!session?.user) {
    redirect(`/login?next=/admin`)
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

  // Role check: Only users with the Admin role can access the /admin panel.
  // Everyone else is sent to the dashboard their role owns, so signing in
  // lands staff in the right panel instead of bouncing back to /login.
  // Admins stay reachable even with a lapsed subscription so they can fix it.
  if (!hasRole(member.roles, Role.Admin)) {
    const home = homePathFor(member.roles)
    redirect(home && home !== "/admin" ? home : "/forbidden")
  }

  return <DashboardShell>{children}</DashboardShell>
}
