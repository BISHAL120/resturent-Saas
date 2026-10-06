"use client"

import * as React from "react"
import Image from "next/image"
import { Star } from "lucide-react"

import { useStorefrontRestaurant } from "@/components/storefront/queries/storefront"

/**
 * Restaurant profile header (spec §8): cover image with the floating
 * logo, centered name and rating · status · cuisine metadata.
 */
export function HeroProfile({
  tenantName,
  logoUrl,
}: {
  tenantName: string
  logoUrl: string | null
}) {
  const restaurant = useStorefrontRestaurant()
  const [logoFailed, setLogoFailed] = React.useState(false)

  const initials =
    tenantName
      .trim()
      .split(/\s+/)
      .map((word) => Array.from(word)[0] ?? "")
      .filter(Boolean)
      .slice(0, 2)
      .join("")
      .toUpperCase() || "S8"

  // Tenant logos are arbitrary URLs — only https or in-app paths, and a
  // failed load falls back to initials (next/image would reject unlisted
  // hosts at render time).
  const safeLogo = React.useMemo(() => {
    if (!logoUrl) return null
    const trimmed = logoUrl.trim()
    if (!/^https:\/\//i.test(trimmed) && !trimmed.startsWith("/")) return null
    return trimmed
  }, [logoUrl])
  const showLogo = !!safeLogo && !logoFailed

  const statusLabel =
    restaurant.openStatus === "closed"
      ? "Closed"
      : restaurant.openStatus === "closing_soon"
        ? `Closing at ${restaurant.closesAt}`
        : "Open Now"
  const statusClass =
    restaurant.openStatus === "closed"
      ? "text-[var(--store8-danger)]"
      : restaurant.openStatus === "closing_soon"
        ? "text-[var(--store8-warning)]"
        : "text-[var(--store8-success)]"

  return (
    <section>
      <div className="relative -mx-4 sm:-mx-6 lg:-mx-8">
        <div className="relative h-[190px] w-full overflow-hidden rounded-b-[20px] sm:h-[210px]">
          <Image
            src={restaurant.coverImageUrl}
            alt=""
            fill
            priority
            sizes="100vw"
            className="object-cover"
          />
          <span className="absolute inset-0 bg-black/10" aria-hidden />
        </div>

        <div className="absolute -bottom-10 left-1/2 -translate-x-1/2">
          <div className="relative size-20 overflow-hidden rounded-[20px] border-4 border-white bg-[var(--brand-soft)] shadow-[0_4px_16px_rgba(0,0,0,0.10)]">
            {showLogo ? (
              // eslint-disable-next-line @next/next/no-img-element -- tenant URLs are not in next.config remotePatterns
              <img
                src={safeLogo}
                alt=""
                onError={() => setLogoFailed(true)}
                className="size-full object-cover"
              />
            ) : (
              <span className="grid size-full place-items-center text-[24px] font-bold text-[var(--brand)]">
                {initials}
              </span>
            )}
          </div>
        </div>
      </div>

      <div className="pt-13 text-center">
        <h1 className="text-[22px] leading-[28px] font-bold text-[var(--foreground)]">
          {tenantName}
        </h1>
        <div className="mt-1.5 flex flex-wrap items-center justify-center gap-x-2 gap-y-0.5 text-[13px] text-[var(--store8-text-secondary)]">
          <span className="inline-flex items-center gap-1 font-semibold text-[var(--foreground)]">
            <Star className="size-3.5 fill-[var(--foreground)]" aria-hidden />
            {restaurant.rating}
          </span>
          <span aria-hidden>•</span>
          <span className={`font-medium ${statusClass}`}>{statusLabel}</span>
          <span aria-hidden>•</span>
          <span>{restaurant.cuisines.join(" • ")}</span>
        </div>
      </div>
    </section>
  )
}
