"use client"

import * as React from "react"
import Link from "next/link"
import { Clock, MapPin, Phone, QrCode } from "lucide-react"

import { useStorefrontRestaurant } from "@/components/storefront/queries/storefront"

import { QrSheet } from "../common/qr-sheet"

const LINKS = [
  { href: "/store-8/menu", label: "Menu" },
  { href: "/store-8/offers", label: "Offers" },
  { href: "/store-8/rewards", label: "Rewards" },
  { href: "/store-8/orders", label: "Orders" },
  { href: "/store-8/favorites", label: "Favourites" },
  { href: "/store-8/profile", label: "Profile" },
]

/** Restaurant information + links (spec §39 footer). */
export function Footer({ tenantName }: { tenantName: string }) {
  const restaurant = useStorefrontRestaurant()
  const [qrOpen, setQrOpen] = React.useState(false)

  const mapHref = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
    restaurant.mapQuery
  )}`

  return (
    <footer className="space-y-4 border-t border-[var(--store8-border-soft)] pt-6 pb-2">
      <div className="space-y-2.5">
        <div className="text-[15px] font-semibold text-[var(--foreground)]">
          {tenantName}
        </div>
        <div className="flex items-start gap-2 text-[13px] text-[var(--store8-text-secondary)]">
          <MapPin className="mt-0.5 size-3.5 shrink-0" aria-hidden />
          <a
            href={mapHref}
            target="_blank"
            rel="noreferrer"
            className="hover:underline"
          >
            {restaurant.address}
          </a>
        </div>
        <div className="flex items-center gap-2 text-[13px] text-[var(--store8-text-secondary)]">
          <Clock className="size-3.5 shrink-0" aria-hidden />
          {restaurant.hours
            .map((entry) => `${entry.days} ${entry.time}`)
            .join(" · ")}
        </div>
        <div className="flex items-center gap-2 text-[13px] text-[var(--store8-text-secondary)]">
          <Phone className="size-3.5 shrink-0" aria-hidden />
          <a
            href={`tel:${restaurant.phone.replace(/[^+\d]/g, "")}`}
            className="hover:underline"
          >
            {restaurant.phone}
          </a>
        </div>
      </div>

      <button
        type="button"
        onClick={() => setQrOpen(true)}
        className="flex w-full items-center gap-3 rounded-[14px] bg-[var(--brand-soft)] p-3.5 text-left"
      >
        <QrCode className="size-5 shrink-0 text-[var(--brand)]" aria-hidden />
        <span className="min-w-0 flex-1">
          <span className="block text-[13px] font-semibold text-[var(--foreground)]">
            Dining in? Scan your table QR
          </span>
          <span className="block text-[12px] text-[var(--store8-text-secondary)]">
            Orders and calls stay linked to your table.
          </span>
        </span>
        <span className="shrink-0 text-[13px] font-semibold text-[var(--brand)]">
          View sample
        </span>
      </button>

      <nav
        aria-label="Footer"
        className="flex flex-wrap gap-x-4 gap-y-2 text-[13px] font-medium text-[var(--store8-text-secondary)]"
      >
        {LINKS.map((link) => (
          <Link
            key={link.href}
            href={link.href}
            className="hover:text-[var(--foreground)]"
          >
            {link.label}
          </Link>
        ))}
      </nav>

      <p className="text-[11px] leading-4 text-[var(--store8-text-muted)]">
        Demo storefront · prices include VAT where shown · images for
        illustration only.
      </p>

      <QrSheet open={qrOpen} onOpenChange={setQrOpen} />
    </footer>
  )
}
