import type { Metadata, Viewport } from "next"
import { Inter } from "next/font/google"
import { notFound } from "next/navigation"

import { Store8Shell } from "@/components/store-front-variants/store-8/store-shell"
import { brandForegroundFor, resolveBrandColor } from "@/lib/storefront/brand"
import { getTenantBySlug } from "@/lib/tenant/server"

export const dynamic = "force-dynamic"

/** iOS safe-area insets only apply with `viewport-fit=cover`. */
export const viewport: Viewport = { viewportFit: "cover" }

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
})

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
    manifest: "/store-8/manifest.webmanifest",
    icons: {
      icon: [{ url: "/store-8/icon", type: "image/png" }],
      apple: [{ url: "/store-8/icon", type: "image/png" }],
    },
    appleWebApp: {
      capable: true,
      statusBarStyle: "default",
      title: name,
    },
  }
}

export default async function StoreEightLayout({
  children,
  params,
}: {
  children: React.ReactNode
  params: Promise<{ slug: string }>
}) {
  const { slug } = await params
  const tenant = await getTenantBySlug(slug.toLowerCase())
  if (!tenant || tenant.status !== "active") notFound()

  // Both values are validated hex colors — safe as CSS text.
  const brand = resolveBrandColor(tenant.primaryColor)
  const brandForeground = brandForegroundFor(tenant.primaryColor)

  return (
    <Store8Shell fontClassName={inter.variable}>
      {/* Tenant brand tokens on :root so the subtree AND portal-rendered
          sheets/dialogs all inherit the same values server-side. */}
      <style>{`:root{--brand:${brand};--primary-foreground:${brandForeground}}`}</style>
      {children}
    </Store8Shell>
  )
}
