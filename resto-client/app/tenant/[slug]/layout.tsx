import { notFound } from "next/navigation"
import { getTenantBySlug } from "@/lib/tenant/server"

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>
}) {
  const { slug } = await params
  const tenant = await getTenantBySlug(slug.toLowerCase())
  return {
    title: tenant ? `${tenant.name} — Operations` : "Workspace not found",
  }
}

export default async function TenantLayout({
  children,
  params,
}: {
  children: React.ReactNode
  params: Promise<{ slug: string }>
}) {
  const { slug } = await params
  if (!slug) notFound()

  const tenant = await getTenantBySlug(slug.toLowerCase())

  // If the workspace does not exist, is suspended or soft-deleted, show 404
  if (!tenant || tenant.status !== "active") {
    notFound()
  }

  return <>{children}</>
}
