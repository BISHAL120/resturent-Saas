import { ImageResponse } from "next/og"

import { brandForegroundFor, resolveBrandColor } from "@/lib/storefront/brand"
import { getTenantBySlug, getTenantSlug } from "@/lib/tenant/server"

export const size = { width: 192, height: 192 }
export const contentType = "image/png"

/**
 * Store-8 app icon — tenant-branded tile. A route handler (not the
 * `icon.tsx` convention) so the emitted URL stays `/store-8/icon`; the
 * convention would link to the internal `/tenant/[slug]/...` path, which
 * the proxy 404s on subdomains.
 */
export async function GET() {
  const slug = await getTenantSlug()
  const tenant = slug ? await getTenantBySlug(slug.toLowerCase()) : null
  const brand = resolveBrandColor(tenant?.primaryColor)
  const foreground = brandForegroundFor(tenant?.primaryColor)
  const initials =
    (tenant?.name ?? "S8")
      .trim()
      .split(/\s+/)
      .map((word) => Array.from(word)[0] ?? "")
      .filter(Boolean)
      .slice(0, 2)
      .join("")
      .toUpperCase() || "S8"

  return new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        background: brand,
        color: foreground,
        fontSize: 80,
        fontWeight: 700,
        letterSpacing: -2,
      }}
    >
      {initials}
    </div>,
    {
      ...size,
      headers: {
        "Cache-Control": "public, max-age=3600, stale-while-revalidate=86400",
      },
    }
  )
}
