import { NextResponse } from "next/server"

import { getTenantBySlug, getTenantSlug } from "@/lib/tenant/server"

/** Tenant-aware PWA manifest for the store-7 storefront. */
export async function GET(): Promise<NextResponse> {
  const slug = await getTenantSlug()
  const tenant = slug ? await getTenantBySlug(slug.toLowerCase()) : null
  const name = tenant?.name ?? "Storefront"

  return NextResponse.json({
    name: `${name} — Order online`,
    short_name: name.slice(0, 12),
    description:
      "Browse the menu, order dine-in, pickup or delivery, and track it live.",
    start_url: "/store-7",
    scope: "/store-7",
    display: "standalone",
    orientation: "portrait",
    background_color: "#f6f6f7",
    theme_color: "#fc8019",
    icons: [
      {
        src: "/store-7/icon",
        sizes: "192x192",
        type: "image/png",
        purpose: "any",
      },
    ],
  })
}
