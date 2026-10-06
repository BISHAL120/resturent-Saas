"use client"

import * as React from "react"
import Link from "next/link"
import { Clock, MapPin, Phone, QrCode } from "lucide-react"

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"

import { QrDialog } from "../common/qr-dialog"
import { useStorefrontRestaurant } from "@/components/storefront/queries/storefront"

const LINKS = [
  { href: "/store-7/menu", label: "Menu" },
  { href: "/store-7/offers", label: "Offers" },
  { href: "/store-7/loyalty", label: "Loyalty" },
  { href: "/store-7/favorites", label: "Favourites" },
  { href: "/store-7/orders", label: "Orders" },
  { href: "/store-7/profile", label: "Profile" },
]

/** Restaurant footer with info, links, QR demo and demo legal copy. */
export function Footer({ tenantName }: { tenantName: string }) {
  const restaurant = useStorefrontRestaurant()
  const [qrOpen, setQrOpen] = React.useState(false)
  const [legal, setLegal] = React.useState<"terms" | "privacy" | null>(null)

  const mapHref = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
    restaurant.mapQuery
  )}`

  return (
    <footer className="space-y-4 border-t border-[var(--store-divider)] pt-5 pb-2">
      <div className="space-y-2.5">
        <div className="text-[15px] font-extrabold tracking-tight text-[var(--store-ink)]">
          {tenantName}
        </div>
        <div className="flex items-start gap-2 text-[12px] text-[var(--store-muted)]">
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
        <div className="flex items-center gap-2 text-[12px] text-[var(--store-muted)]">
          <Clock className="size-3.5 shrink-0" aria-hidden />
          {restaurant.hours.map((h) => `${h.days} ${h.time}`).join(" · ")}
        </div>
        <div className="flex items-center gap-2 text-[12px] text-[var(--store-muted)]">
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
        className="flex w-full items-center gap-2.5 rounded-2xl border border-dashed border-[#fc8019]/50 bg-[#fff1e6]/50 p-3 text-left"
      >
        <QrCode className="size-5 shrink-0 text-[#e06d0c]" aria-hidden />
        <span className="min-w-0 flex-1">
          <span className="block text-[12px] font-bold text-[var(--store-ink)]">
            Dining in? Scan your table QR
          </span>
          <span className="block text-[11px] text-[var(--store-muted)]">
            Orders, calls and the bill stay linked to your table.
          </span>
        </span>
        <span className="shrink-0 text-[11px] font-bold text-[#fc8019]">
          View sample
        </span>
      </button>

      <nav
        aria-label="Footer"
        className="flex flex-wrap gap-x-4 gap-y-2 text-[12px] font-semibold text-[var(--store-muted)]"
      >
        {LINKS.map((link) => (
          <Link
            key={link.href}
            href={link.href}
            className="hover:text-[var(--store-ink)]"
          >
            {link.label}
          </Link>
        ))}
        <button
          type="button"
          onClick={() => setLegal("terms")}
          className="hover:text-[var(--store-ink)]"
        >
          Terms
        </button>
        <button
          type="button"
          onClick={() => setLegal("privacy")}
          className="hover:text-[var(--store-ink)]"
        >
          Privacy
        </button>
      </nav>

      <p className="text-[10px] leading-relaxed text-[var(--store-muted)]">
        Demo storefront · prices include VAT where shown · images for
        illustration only.
      </p>

      <QrDialog open={qrOpen} onOpenChange={setQrOpen} />
      <Dialog
        open={legal !== null}
        onOpenChange={(open) => !open && setLegal(null)}
      >
        <DialogContent className="store-scope w-[min(92vw,26rem)] rounded-2xl">
          <DialogHeader>
            <DialogTitle>
              {legal === "terms" ? "Terms of service" : "Privacy policy"}
            </DialogTitle>
            <DialogDescription>
              {legal === "terms"
                ? "Placeholder terms for this storefront demo. A real deployment serves branch-configured legal content."
                : "Placeholder privacy policy for this storefront demo. Anonymous visit data never leaves this browser session."}
            </DialogDescription>
          </DialogHeader>
        </DialogContent>
      </Dialog>
    </footer>
  )
}
