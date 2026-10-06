import type { Metadata } from "next"
import { notFound } from "next/navigation"

import { StoreShell } from "@/components/store-front-variants/store-7/store-shell"
import { getTenantBySlug } from "@/lib/tenant/server"

export const dynamic = "force-dynamic"

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>
}): Promise<Metadata> {
  const { slug } = await params
  const tenant = await getTenantBySlug(slug.toLowerCase())
  const name = tenant?.name ?? "Storefront"
  return {
    title: {
      default: `Order from ${name}`,
      template: `%s · ${name}`,
    },
    description:
      "Browse the menu, order dine-in, pickup or delivery, and track it live.",
    manifest: "/store-7/manifest.webmanifest",
    // Explicit URLs: file conventions would emit the internal
    // /tenant/[slug]/... path, which the proxy 404s on the subdomain.
    icons: {
      icon: [{ url: "/store-7/icon", type: "image/png" }],
      apple: [{ url: "/store-7/icon", type: "image/png" }],
    },
    appleWebApp: {
      capable: true,
      statusBarStyle: "default",
      title: name,
    },
  }
}

export default async function StoreSevenLayout({
  children,
  params,
}: {
  children: React.ReactNode
  params: Promise<{ slug: string }>
}) {
  const { slug } = await params
  const tenant = await getTenantBySlug(slug.toLowerCase())
  if (!tenant || tenant.status !== "active") notFound()

  return <StoreShell tenantName={tenant.name}>{children}</StoreShell>
}
