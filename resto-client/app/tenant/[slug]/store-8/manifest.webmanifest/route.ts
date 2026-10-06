import { NextResponse } from "next/server"

import { resolveBrandColor } from "@/lib/storefront/brand"
import { getTenantBySlug, getTenantSlug } from "@/lib/tenant/server"

/** Tenant-aware PWA manifest for the store-8 storefront. */
export async function GET(): Promise<NextResponse> {
  const slug = await getTenantSlug()
  const tenant = slug ? await getTenantBySlug(slug.toLowerCase()) : null
  const name = tenant?.name ?? "Storefront"
  const themeColor = resolveBrandColor(tenant?.primaryColor)

  return NextResponse.json(
    {
      name: `${name} — Order online`,
      short_name: name.split(/\s+/)[0]?.slice(0, 12) ?? name,
      description:
        "Browse the menu, order dine-in, pickup or delivery, and track it live.",
      start_url: "/store-8",
      scope: "/store-8",
      display: "standalone",
      orientation: "portrait",
      background_color: "#ffffff",
      theme_color: themeColor,
      icons: [
        {
          src: "/store-8/icon",
          sizes: "192x192",
          type: "image/png",
          purpose: "any",
        },
      ],
    },
    {
      headers: {
        "Content-Type": "application/manifest+json",
        "Cache-Control": "public, max-age=3600, stale-while-revalidate=86400",
      },
    }
  )
}
