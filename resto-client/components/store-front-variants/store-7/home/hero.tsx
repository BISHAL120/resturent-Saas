"use client"

import Image from "next/image"
import Link from "next/link"
import { Bike, ShoppingBag, Star, UtensilsCrossed } from "lucide-react"

import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"

import { useTableContext } from "@/lib/storefront/state"
import { useStorefrontRestaurant } from "@/components/storefront/queries/storefront"

/** Restaurant hero — cover, floating logo, status, service options. */
export function Hero({ tenantName }: { tenantName: string }) {
  const restaurant = useStorefrontRestaurant()
  const table = useTableContext()

  const initials =
    tenantName
      .trim()
      .split(/\s+/)
      .map((word) => word[0])
      .filter(Boolean)
      .slice(0, 2)
      .join("")
      .toUpperCase() || "S7"

  return (
    <section className="space-y-3">
      <div className="relative">
        <div className="relative h-44 overflow-hidden rounded-3xl sm:h-56">
          <Image
            src={restaurant.coverImageUrl}
            alt=""
            fill
            priority
            sizes="(max-width: 768px) 100vw, 768px"
            className="object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-black/10 to-transparent" />
          <div className="absolute inset-x-3 bottom-3 flex flex-wrap items-center justify-end gap-1.5">
            <span className="inline-flex items-center gap-1 rounded-full bg-white/95 px-2.5 py-1 text-[11px] font-bold text-black">
              <Bike className="size-3.5 text-[#fc8019]" aria-hidden />
              {restaurant.delivery.etaLabel}
            </span>
            <span className="inline-flex items-center gap-1 rounded-full bg-white/95 px-2.5 py-1 text-[11px] font-bold text-black">
              Free delivery over ৳{restaurant.delivery.freeOverMinor / 100}
            </span>
          </div>
        </div>
        <div
          aria-hidden
          className="absolute -bottom-6 left-4 grid size-16 place-items-center rounded-2xl border-4 border-[var(--store-canvas)] bg-gradient-to-br from-[#fc8019] to-[#e8590c] text-[22px] font-extrabold text-white shadow-lg"
        >
          {initials}
        </div>
      </div>

      <div className="pt-6">
        <div className="flex flex-wrap items-center gap-2">
          <h1 className="text-[22px] leading-tight font-extrabold tracking-tight text-[var(--store-ink)]">
            {tenantName}
          </h1>
          <span className="inline-flex items-center gap-1 rounded-full bg-[#48c479]/12 px-2 py-0.5 text-[11px] font-bold text-[#1f7a4d]">
            <span className="size-1.5 rounded-full bg-[#48c479]" aria-hidden />
            Open · closes {restaurant.closesAt}
          </span>
        </div>
        <p className="mt-1 text-[12px] text-[var(--store-muted)]">
          {restaurant.tagline}
        </p>
        <div className="mt-2 flex flex-wrap items-center gap-2 text-[11px] font-semibold text-[var(--store-muted)]">
          <span className="inline-flex items-center gap-1">
            <Star
              className="size-3.5 fill-[#fc8019] text-[#fc8019]"
              aria-hidden
            />
            {restaurant.rating} (
            {restaurant.ratingCount.toLocaleString("en-US")})
          </span>
          <span aria-hidden>·</span>
          <span>{restaurant.priceLevel}</span>
          {table.tableLabel && (
            <>
              <span aria-hidden>·</span>
              <span className="rounded-full bg-[#fff1e6] px-2 py-0.5 font-bold text-[#b45309]">
                {table.tableLabel}
              </span>
            </>
          )}
        </div>
      </div>

      <div className="grid grid-cols-3 gap-2">
        <ServiceTile
          icon={<Bike className="size-4" aria-hidden />}
          title="Delivery"
          subtitle={restaurant.delivery.etaLabel}
          active={!table.tableLabel}
        />
        <ServiceTile
          icon={<ShoppingBag className="size-4" aria-hidden />}
          title="Pickup"
          subtitle={restaurant.pickup.etaLabel}
        />
        <ServiceTile
          icon={<UtensilsCrossed className="size-4" aria-hidden />}
          title="Dine-in"
          subtitle={table.tableLabel ?? "Scan QR"}
          active={!!table.tableLabel}
        />
      </div>

      <div className="flex gap-2">
        <Button
          asChild
          className="h-12 flex-1 rounded-xl text-[13px] font-extrabold tracking-[0.06em] uppercase"
        >
          <Link href="/store-7/menu">Order now</Link>
        </Button>
        <Button
          asChild
          variant="outline"
          className="h-12 rounded-xl border-[var(--store-divider)] text-[13px] font-bold"
        >
          <Link href="/store-7/offers">Offers</Link>
        </Button>
      </div>
    </section>
  )
}

function ServiceTile({
  icon,
  title,
  subtitle,
  active,
}: {
  icon: React.ReactNode
  title: string
  subtitle: string
  active?: boolean
}) {
  return (
    <div
      className={cn(
        "rounded-2xl border p-2.5 text-center",
        active
          ? "border-[#fc8019]/50 bg-[#fff1e6]/60"
          : "border-[var(--store-divider)] bg-card"
      )}
    >
      <span className="mx-auto grid size-8 place-items-center rounded-full bg-[#fff1e6] text-[#e06d0c]">
        {icon}
      </span>
      <div className="mt-1 text-[12px] font-bold text-[var(--store-ink)]">
        {title}
      </div>
      <div className="truncate text-[10px] text-[var(--store-muted)]">
        {subtitle}
      </div>
    </div>
  )
}
